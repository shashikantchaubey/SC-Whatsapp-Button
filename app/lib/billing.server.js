/**
 * Plan lookup. With Shopify App Pricing, Shopify hosts plan selection and
 * creates the subscription; we only read it. The decision logic lives in
 * ./plan.js (unit tested); see the comment there for why it uses the plan handle.
 */
import { PLAN_FREE, PLAN_PREMIUM } from "./settings";
import { hasPaidSubscription, parseFreeHandles } from "./plan";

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

export async function getPlan(admin) {
  const res = await admin.graphql(PLAN_QUERY);
  const { data } = await res.json();
  const subs = data.currentAppInstallation.activeSubscriptions ?? [];
  // eslint-disable-next-line no-undef
  const freeHandles = parseFreeHandles(process.env.FREE_PLAN_HANDLES);
  return hasPaidSubscription(subs, freeHandles) ? PLAN_PREMIUM : PLAN_FREE;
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

