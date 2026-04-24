// app/routes/webhooks.customers.create.jsx
import shopify, {
  authenticate,
  sessionStorage,
  apiVersion,
} from "../shopify.server";
import prisma from "../db.server";

export const action = async ({ request }) => {
  console.log("[customers/create] webhook received");

  const { topic, shop, session, payload } = await authenticate.webhook(request);

  console.log("[customers/create] topic:", topic, "shop:", shop);

  if (topic !== "CUSTOMERS_CREATE") {
    console.log("[customers/create] Unexpected topic:", topic);
    return new Response("Unhandled webhook topic", { status: 404 });
  }

  if (!shop) {
    console.warn("[customers/create] No shop in webhook");
    return new Response(null, { status: 200 });
  }

  let effectiveSession = session;
  if (!effectiveSession) {
    const sessions = await sessionStorage.findSessionsByShop(shop);
    effectiveSession =
      sessions.find((s) => !s.isOnline) || sessions[0] || null;

    if (!effectiveSession) {
      console.warn(
        "[customers/create] No stored session found for shop:",
        shop,
      );
      return new Response(null, { status: 200 });
    }

    console.log(
      "[customers/create] Loaded session from storage. isOnline:",
      effectiveSession.isOnline,
    );
  }

  if (!payload) {
    console.warn("[customers/create] No payload in webhook");
    return new Response(null, { status: 200 });
  }

  const email = payload.email;
  const adminGraphqlId = payload.admin_graphql_api_id; // "gid://shopify/Customer/..."

  console.log("[customers/create] payload email:", email);
  console.log("[customers/create] payload admin_graphql_api_id:", adminGraphqlId);

  if (!email || !adminGraphqlId) {
    console.warn("[customers/create] Missing email or admin_graphql_api_id");
    return new Response(null, { status: 200 });
  }

  // 1) Build referral code (same as before)
  const firstPart = email.split("@")[0] || "";
  const random5 = Math.floor(10000 + Math.random() * 90000).toString();
  const referralCode = `BURDA-${firstPart}${random5}`;

  console.log("[customers/create] referralCode:", referralCode);

  // 2) Save referral code to metafield
  const METAFIELDS_MUTATION = `#graphql
    mutation MetafieldsSet($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        metafields {
          key
          namespace
          value
          createdAt
          updatedAt
        }
        userErrors {
          field
          message
          code
        }
      }
    }
  `;

  const metafieldsVariables = {
    metafields: [
      {
        ownerId: adminGraphqlId,
        key: "referral_code",
        type: "single_line_text_field",
        value: referralCode,
      },
    ],
  };

  try {
    const endpoint = `https://${effectiveSession.shop}/admin/api/${apiVersion}/graphql.json`;

    // --- Write metafield ---
    const metafieldResponse = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": effectiveSession.accessToken,
      },
      body: JSON.stringify({
        query: METAFIELDS_MUTATION,
        variables: metafieldsVariables,
      }),
    });

    const metafieldBody = await metafieldResponse.json();

    console.log(
      "[customers/create] metafieldsSet result:",
      JSON.stringify(metafieldBody, null, 2),
    );

    const metafieldErrors =
      metafieldBody?.data?.metafieldsSet?.userErrors ?? [];

    if (metafieldErrors.length > 0) {
      console.error(
        "[customers/create] metafieldsSet userErrors:",
        metafieldErrors,
      );
    }

   
        // --- Create discount code for this referral ---
    const DISCOUNT_MUTATION = `#graphql
      mutation CreateReferralDiscount($basicCodeDiscount: DiscountCodeBasicInput!) {
        discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
          codeDiscountNode {
            id
            codeDiscount {
              ... on DiscountCodeBasic {
                title
                startsAt
                endsAt
                appliesOncePerCustomer
              }
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const now = new Date().toISOString();

    const discountVariables = {
      basicCodeDiscount: {
        title: `Referral for ${email}`,
        code: referralCode,        // same as referral code
        startsAt: now,
        // endsAt: "2026-12-31T23:59:59Z", // optional

        // Who can use the discount: all buyers
        context: {
          all: "ALL",                 // required context field – all buyers
        },

        customerGets: {
          value: {
            percentage: 0.15,      // 15% off
          },
          items: {
            all: true,             // applies to all items
          },
        },

        // One use per customer (any buyer can use it, but only once each)
        appliesOncePerCustomer: true,
      },
    };

    const discountResponse = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": effectiveSession.accessToken,
      },
      body: JSON.stringify({
        query: DISCOUNT_MUTATION,
        variables: discountVariables,
      }),
    });

    const discountBody = await discountResponse.json();

    console.log(
      "[customers/create] discountCodeBasicCreate result:",
      JSON.stringify(discountBody, null, 2),
    );

    const discountErrors =
      discountBody?.data?.discountCodeBasicCreate?.userErrors ?? [];

    if (discountErrors.length > 0) {
      console.error(
        "[customers/create] discountCodeBasicCreate userErrors:",
        discountErrors,
      );
    }

    // 3) Store referral code in Prisma database
    try {
      const existingCode = await prisma.referralCode.findUnique({
        where: { customerId: adminGraphqlId },
      });

      if (existingCode) {
        console.log(
          "[customers/create] ReferralCode already exists for customer:",
          adminGraphqlId,
        );
      } else {
        const newReferralCode = await prisma.referralCode.create({
          data: {
            customerId: adminGraphqlId,
            code: referralCode,
          },
        });

        console.log(
          "[customers/create] Created ReferralCode record:",
          newReferralCode.id,
        );

        // 4) Create initial Wallet record for this customer
        const newWallet = await prisma.wallet.create({
          data: {
            referralCodeId: newReferralCode.id,
            customerId: adminGraphqlId,
            totalCredits: 0,
            pendingCredits: 0,
            approvedCredits: 0,
          },
        });

        console.log("[customers/create] Created Wallet record:", newWallet.id);
      }
    } catch (prismaError) {
      console.error(
        "[customers/create] Error storing referral code in database:",
        prismaError,
      );
    }

  } catch (error) {
    console.error(
      "[customers/create] Error handling referral metafield/discount:",
      error,
    );
  }

  return new Response(null, { status: 200 });
};