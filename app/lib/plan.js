/**
 * Decide whether a shop is on a paid (Premium) plan from its active app
 * subscriptions. Pure function with no imports, so it can be unit tested with
 * `npm test` (tests/plan.test.mjs).
 *
 * Why the plan HANDLE and not the price:
 *  - Choosing the FREE plan can still create an ACTIVE subscription, so "has an
 *    active subscription" is not enough.
 *  - On development stores a paid plan is free to test and Shopify reports it
 *    with a price of 0.0 and no discount, so the price can't identify it.
 *  - The plan handle (set in the Partner Dashboard, shown as plan_handle) is
 *    Shopify's stable identifier for a plan.
 *
 * Rule: Premium = an ACTIVE subscription whose plan handle is NOT a free plan.
 * Free plan handles default to "basic". Override with the FREE_PLAN_HANDLES
 * environment variable (comma separated) if you rename or add free plans.
 * If Shopify gives no handle (subscriptions made some other way), fall back to
 * "recurring base price above 0".
 */
export const DEFAULT_FREE_PLAN_HANDLES = ["basic"];

export function parseFreeHandles(value) {
  const list = String(value ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return list.length ? list : DEFAULT_FREE_PLAN_HANDLES;
}

export function hasPaidSubscription(subscriptions, freeHandles = DEFAULT_FREE_PLAN_HANDLES) {
  const free = freeHandles.map((h) => h.toLowerCase());
  return (subscriptions ?? []).some(
    (sub) =>
      sub?.status === "ACTIVE" &&
      (sub.lineItems ?? []).some((item) => {
        const d = item?.plan?.pricingDetails;
        if (d?.__typename !== "AppRecurringPricing") return false;
        if (d.planHandle) return !free.includes(String(d.planHandle).toLowerCase());
        return Number(d.price?.amount) > 0;
      }),
  );
}
