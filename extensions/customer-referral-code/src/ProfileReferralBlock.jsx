// extensions/customer-referral-code/src/ProfileReferralBlock.jsx

import "@shopify/ui-extensions/preact";
import { render } from "preact";
import { useState, useEffect } from "preact/hooks";

const API_VERSION = "2026-01";


const METAFIELD_NAMESPACE = 'app--351696388097';
const METAFIELD_KEY = 'referral_code';

export default async () => {
  render(<Extension />, document.body);
};

function Extension() {
  const [loading, setLoading] = useState(true);
  const [referralCode, setReferralCode] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchReferralCode() {
      try {
 const response = await fetch(
          `shopify://customer-account/api/${API_VERSION}/graphql.json`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              query: `
                query CustomerReferralCode($namespace: String!, $key: String!) {
                  customer {
                    id
                    metafield(namespace: $namespace, key: $key) {
                      value
                      type
                      key
                    }
                  }
                }
              `,
              variables: {
                namespace: METAFIELD_NAMESPACE,
                key: METAFIELD_KEY,
              },
            }),
          },
        );

        const json = await response.json();

        console.log(json);

        const metafield = json?.data?.customer?.metafield || null;
        setReferralCode(metafield?.value ?? null);
      } catch (err) {
        console.error(
          "[customer-referral-code] Error fetching referral code:",
          err,
        );
        setError(err);
      } finally {
        setLoading(false);
      }
    }

    fetchReferralCode();
  }, []);

  if (loading) {
    return (
      <s-banner>
        <s-text>Loading your referral code...</s-text>
      </s-banner>
    );
  }

  if (error) {
    return (
      <s-banner status="critical">
        <s-text>
          We couldn’t load your referral code. Please try again later.
        </s-text>
      </s-banner>
    );
  }

  if (!referralCode) {
    return (
      <s-banner>
        <s-text>You don’t have a referral code yet.</s-text>
      </s-banner>
    );
  }

  return (
    <s-banner>
      <s-text>Your referral code: {referralCode}</s-text>
    </s-banner>
  );
}