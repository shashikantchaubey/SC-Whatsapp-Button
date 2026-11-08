/**
 * Plan lookup. With Managed Pricing, Shopify hosts plan selection and creates
 * the subscription; we only read it. Any ACTIVE subscription means Premium
 * (the free plan has no subscription). Trials count as ACTIVE.
 */
import { PLAN_FREE, PLAN_PREMIUM } from "./settings";

const PLAN_QUERY = `#graphql
  query ActivePlan {
    currentAppInstallation {
      activeSubscriptions { id name status trialDays currentPeriodEnd }
    }
  }`;

export async function getPlan(admin) {
  const res = await admin.graphql(PLAN_QUERY);
  const { data } = await res.json();
  const subs = data.currentAppInstallation.activeSubscriptions ?? [];
  return subs.some((s) => s.status === "ACTIVE") ? PLAN_PREMIUM : PLAN_FREE;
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

/** Details of the active subscription (trial info), or null on the free plan. */
export async function getActiveSubscription(admin) {
  const res = await admin.graphql(PLAN_QUERY);
  const { data } = await res.json();
  return (
    (data.currentAppInstallation.activeSubscriptions ?? []).find(
      (s) => s.status === "ACTIVE",
    ) ?? null
  );
}
