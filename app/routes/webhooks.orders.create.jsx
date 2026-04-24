// app/routes/webhooks.orders.create.jsx

import shopify, {
  authenticate,
  sessionStorage,
  apiVersion,
} from "../shopify.server";

const REFERRAL_TAG = "referralapplied";
const REFERRAL_CODE_PREFIX = "BURDA-";

export const action = async ({ request }) => {
  console.log("[orders/create] webhook received");

  const { topic, shop, session, payload } = await authenticate.webhook(request);

  console.log("[orders/create] topic:", topic, "shop:", shop);

  if (topic !== "ORDERS_CREATE") {
    console.log("[orders/create] Unexpected topic:", topic);
    return new Response("Unhandled webhook topic", { status: 404 });
  }

  if (!shop) {
    console.warn("[orders/create] No shop in webhook");
    return new Response(null, { status: 200 });
  }

  // Find or load an offline session for this shop
  let effectiveSession = session;
  if (!effectiveSession) {
    const sessions = await sessionStorage.findSessionsByShop(shop);
    effectiveSession =
      sessions.find((s) => !s.isOnline) || sessions[0] || null;

    if (!effectiveSession) {
      console.warn("[orders/create] No stored session found for shop:", shop);
      return new Response(null, { status: 200 });
    }

    console.log(
      "[orders/create] Loaded session from storage. isOnline:",
      effectiveSession.isOnline,
    );
  }

  if (!payload) {
    console.warn("[orders/create] No payload in webhook");
    return new Response(null, { status: 200 });
  }

  const orderGraphqlId = payload.admin_graphql_api_id; // "gid://shopify/Order/..."
  const discountCodes = payload.discount_codes || [];

  console.log("[orders/create] admin_graphql_api_id:", orderGraphqlId);
  console.log("[orders/create] discount_codes:", discountCodes);

  if (!orderGraphqlId) {
    console.warn("[orders/create] Missing admin_graphql_api_id");
    return new Response(null, { status: 200 });
  }

  // Check if any discount code looks like one of your referral codes
  const hasReferralCode = discountCodes.some((dc) => {
    if (!dc || !dc.code) return false;
    return dc.code.startsWith(REFERRAL_CODE_PREFIX);
  });

  if (!hasReferralCode) {
    console.log("[orders/create] No referral discount code found on order");
    return new Response(null, { status: 200 });
  }

  console.log(
    "[orders/create] Referral discount detected. Adding tag:",
    REFERRAL_TAG,
  );

  // --- GraphQL mutation to add a tag to the order ---
  const ADD_REFERRAL_TAG_MUTATION = `#graphql
    mutation AddReferralTagToOrder($id: ID!, $tags: [String!]!) {
      tagsAdd(id: $id, tags: $tags) {
        node {
          id
        }
        userErrors {
          message
          field
        }
      }
    }
  `;

  const variables = {
    id: orderGraphqlId,
    tags: [REFERRAL_TAG],
  };

  try {
    const endpoint = `https://${effectiveSession.shop}/admin/api/${apiVersion}/graphql.json`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": effectiveSession.accessToken,
      },
      body: JSON.stringify({
        query: ADD_REFERRAL_TAG_MUTATION,
        variables,
      }),
    });

    const body = await response.json();

    console.log(
      "[orders/create] tagsAdd result:",
      JSON.stringify(body, null, 2),
    );

    const userErrors = body?.data?.tagsAdd?.userErrors ?? [];
    if (userErrors.length > 0) {
      console.error("[orders/create] tagsAdd userErrors:", userErrors);
    }
  } catch (error) {
    console.error("[orders/create] Error adding referral tag:", error);
  }

  return new Response(null, { status: 200 });
};