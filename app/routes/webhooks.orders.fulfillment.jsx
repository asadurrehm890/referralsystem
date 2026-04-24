// app/routes/webhooks.orders.fulfillment.jsx

import prisma from "../db.server";
import shopify, {
  authenticate,
  sessionStorage,
  apiVersion,
} from "../shopify.server";

export const action = async ({ request }) => {
  console.log("[orders/fulfillment] webhook received");

  const { topic, shop, session, payload } = await authenticate.webhook(request);

  console.log("[orders/fulfillment] topic:", topic, "shop:", shop);

  if (topic !== "ORDERS_FULFILLED") {
    console.log("[orders/fulfillment] Unexpected topic:", topic);
    return new Response("Unhandled webhook topic", { status: 404 });
  }

  if (!shop) {
    console.warn("[orders/fulfillment] No shop in webhook");
    return new Response(null, { status: 200 });
  }

  // Find or load an offline session for this shop
  let effectiveSession = session;
  if (!effectiveSession) {
    const sessions = await sessionStorage.findSessionsByShop(shop);
    effectiveSession =
      sessions.find((s) => !s.isOnline) || sessions[0] || null;

    if (!effectiveSession) {
      console.warn("[orders/fulfillment] No stored session found for shop:", shop);
      return new Response(null, { status: 200 });
    }

    console.log(
      "[orders/fulfillment] Loaded session from storage. isOnline:",
      effectiveSession.isOnline,
    );
  }

  if (!payload) {
    console.warn("[orders/fulfillment] No payload in webhook");
    return new Response(null, { status: 200 });
  }

  const orderId = payload.id; // Order ID (number)
  const orderGraphqlId = payload.admin_graphql_api_id; // "gid://shopify/Order/..."
  const customerId = payload.customer?.id; // Customer ID who placed the order
  const orderTotal = parseFloat(payload.total_price || 0); // Total paid amount
  const discountCodes = payload.discount_codes || [];

  console.log("[orders/fulfillment] orderId:", orderId);
  console.log("[orders/fulfillment] customerId:", customerId);
  console.log("[orders/fulfillment] orderTotal:", orderTotal);
  console.log("[orders/fulfillment] discountCodes:", discountCodes);

  if (!orderId || !customerId || !orderGraphqlId) {
    console.warn("[orders/fulfillment] Missing required order data");
    return new Response(null, { status: 200 });
  }

  // Find referral discount code used (BURDA- format)
  const referralCode = discountCodes.find((dc) =>
    dc?.code?.startsWith("BURDA-"),
  )?.code;

  if (!referralCode) {
    console.log(
      "[orders/fulfillment] No referral code found on order:",
      orderId,
    );
    return new Response(null, { status: 200 });
  }

  console.log(
    "[orders/fulfillment] Found referral code:",
    referralCode,
    "on order:",
    orderId,
  );

  try {
    // 1. Find the ReferralCode record
    const codeRecord = await prisma.referralCode.findUnique({
      where: { code: referralCode },
    });

    if (!codeRecord) {
      console.warn("[orders/fulfillment] ReferralCode not found in DB:", referralCode);
      return new Response(null, { status: 200 });
    }

    console.log("[orders/fulfillment] Found ReferralCode record:", codeRecord.id);

    const referrerId = codeRecord.customerId; // The person who shared the code

    // 2. Prevent self-referral
    if (referrerId === customerId) {
      console.log(
        "[orders/fulfillment] Self-referral detected. Not creating credit.",
      );
      return new Response(null, { status: 200 });
    }

    // 3. Check if credit already exists for this order
    const existingCredit = await prisma.referralCredit.findFirst({
      where: {
        orderId: orderId.toString(),
      },
    });

    if (existingCredit) {
      console.log(
        "[orders/fulfillment] Credit already exists for order:",
        orderId,
      );
      return new Response(null, { status: 200 });
    }

    // 4. Calculate 7% credit
    // Credit = 7% of net paid amount
    // For now, we use the total price as the net paid (excluding shipping)
    // Adjustment: if we need to subtract shipping, we'd need to calculate differently
    const creditAmount = orderTotal * 0.07;

    console.log(
      "[orders/fulfillment] Calculated credit: 7% of",
      orderTotal,
      "=",
      creditAmount,
    );

    // 5. Create ReferralCredit record
    const referralCredit = await prisma.referralCredit.create({
      data: {
        referrerId,
        referralCodeId: codeRecord.id,
        referredCustomerId: customerId,
        orderId: orderId.toString(),
        orderGraphqlId,
        orderTotal,
        creditAmount,
        status: "approved", // Approved because order is fulfilled
        orderCreatedAt: new Date(payload.created_at),
        orderFulfilledAt: new Date(),
      },
    });

    console.log("[orders/fulfillment] Created ReferralCredit:", referralCredit.id);

    // 6. Update or create Wallet
    let wallet = await prisma.wallet.findUnique({
      where: { referralCodeId: codeRecord.id },
    });

    if (!wallet) {
      console.log(
        "[orders/fulfillment] Wallet not found. Creating new wallet for:",
        referrerId,
      );
      wallet = await prisma.wallet.create({
        data: {
          referralCodeId: codeRecord.id,
          customerId: referrerId,
          totalCredits: creditAmount,
          approvedCredits: creditAmount,
          pendingCredits: 0,
        },
      });
    } else {
      console.log("[orders/fulfillment] Found existing wallet:", wallet.id);
      wallet = await prisma.wallet.update({
        where: { id: wallet.id },
        data: {
          totalCredits: {
            increment: creditAmount,
          },
          approvedCredits: {
            increment: creditAmount,
          },
        },
      });
    }

    console.log("[orders/fulfillment] Updated wallet:", wallet.id);

    // 7. Create audit transaction
    await prisma.creditTransaction.create({
      data: {
        walletId: wallet.id,
        type: "earned",
        amount: creditAmount,
        reason: `Order #${orderId} fulfilled with referral code ${referralCode}`,
      },
    });

    console.log("[orders/fulfillment] Created credit transaction");

    console.log(
      "[orders/fulfillment] Successfully processed referral credit for order:",
      orderId,
    );
  } catch (error) {
    console.error("[orders/fulfillment] Error processing referral credit:", error);
  }

  return new Response(null, { status: 200 });
};
