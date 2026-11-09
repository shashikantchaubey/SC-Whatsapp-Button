/**
 * Plan lookup. With Shopify App Pricing, Shopify hosts plan selection and
 * creates the subscription; we only read it.
 *
 * A FREE plan can still create an ACTIVE subscription (price 0), so "has an
 * active subscription" is NOT the same as "is Premium". A shop is Premium only
 * when an ACTIVE subscription has a recurring plan with a base price above 0.
 * The base price is used (not the charged amount) because dev stores get paid
 * plans for free via a discount: the base price stays above 0, so Premium
 * features still unlock there, and a free plan always has a base price of 0.
 */
import { PLAN_FREE, PLAN_PREMIUM } from "./settings";

const PLAN_QUERY = `#graphql
  query ActivePlan {
    currentAppInstallation {
      activeSubscriptions {
        id
        name
        status
        trialDays
        currentPeriodEnd
        lineItems {
          plan {
            pricingDetails {
              __typename
              ... on AppRecurringPricing {
                planHandle
                price { amount }
              }
            }
          }
        }
      }
    }
  }`;

/** True if any ACTIVE subscription has a recurring plan priced above 0. */
export function hasPaidSubscription(subscriptions) {
  return (subscriptions ?? []).some(
    (sub) =>
      sub.status === "ACTIVE" &&
      (sub.lineItems ?? []).some((item) => {
        const d = item.plan?.pricingDetails;
        return (
          d?.__typename === "AppRecurringPricing" &&
          Number(d.price?.amount) > 0
        );
      }),
  );
}

export async function getPlan(admin) {
  const res = await admin.graphql(PLAN_QUERY);
  const { data } = await res.json();
  const subs = data.currentAppInstallation.activeSubscriptions ?? [];
  return hasPaidSubscription(subs) ? PLAN_PREMIUM : PLAN_FREE;
}

/**
 * Shopify-hosted plan selection page (Managed Pricing).
 * SHOPIFY_APP_HANDLE is the app's handle from the Partner Dashboard
 * (App > Settings > "App handle", the slug in the app's App Store URL).
 */
export function pricingUrl(shop) {
  const store = shop.replace(".myshopify.com", "");
  // eslint-disable-next-line no-undef
  const handle = process.env.SHOPIFY_APP_HANDLE || "";
  if (!handle) return null;
  return `https://admin.shopify.com/store/${store}/charges/${handle}/pricing_plans`;
}

