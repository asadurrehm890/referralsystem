// extensions/referral-self-use-guard/src/cart_lines_discounts_generate_run.js

/**
 * @typedef {import("../generated/api").CartLinesDiscountsGenerateRunInput} RunInput
 * @typedef {import("../generated/api").CartLinesDiscountsGenerateRunResult} CartLinesDiscountsGenerateRunResult
 */

const REFERRAL_PREFIX = "BURDA-";

/**
 * Discount Function target for cart lines.
 *
 * This function runs at "cart.lines.discounts.generate.run".
 * It can see:
 *  - input.cart.buyerIdentity.customer.metafield(...).value  (the customer's referral_code)
 *  - input.enteredDiscountCodes[]                            (codes entered by the buyer)
 *
 * If the logged-in customer's referral_code metafield equals
 * an entered discount code, we REJECT that code.
 *
 * @param {RunInput} input
 * @returns {CartLinesDiscountsGenerateRunResult}
 */
export function cartLinesDiscountsGenerateRun(input) {

  console.log(input);
  const cart = input.cart;
  const enteredDiscountCodes = input.enteredDiscountCodes || [];

  console.log(enteredDiscountCodes);

  // 1. Get current logged-in customer (if any)
  const buyerIdentity = cart?.buyerIdentity || null;
  const customer = buyerIdentity?.customer || null;

  console.log(buyerIdentity);
  console.log(customer);

  if (!customer) {
    // Not logged in → do nothing (no rejection)
    return {
      operations: [],
    };
  }

  // 2. Get customer's referral_code metafield value
  const metafield = customer.metafield || null;
  const customerReferralCode = metafield?.value || null;

  if (!customerReferralCode || customerReferralCode.length === 0) {
    // Customer has no referral code → do nothing
    return {
      operations: [],
    };
  }

  // 3. Find entered discount codes that:
  //    - start with "BURDA-"
  //    - are rejectable
  //    - equal the customer's own referral code
  const codesToReject = [];

  for (const entered of enteredDiscountCodes) {
    const code = entered.code;
    const rejectable = entered.rejectable;

    if (!code || typeof code !== "string") continue;
    if (!rejectable) continue; // Shopify says we can't reject this one

    const upperCode = code.toUpperCase();
    if (!upperCode.startsWith(REFERRAL_PREFIX)) {
      // Not a referral code → ignore
      continue;
    }

    // If this code is exactly the customer's referral code, reject it
    if (code === customerReferralCode) {
      codesToReject.push({ code });
    }
  }

  if (codesToReject.length === 0) {
    // No self-referral codes to reject
    return {
      operations: [],
    };
  }

  // 4. Tell Shopify to reject those discount codes and show a message
  return {
    operations: [
      {
        enteredDiscountCodesReject: {
          codes: codesToReject,
          message: "You can’t use your own referral code.",
        },
      },
    ],
  };
}