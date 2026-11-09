import { test } from "node:test";
import assert from "node:assert/strict";
import { hasPaidSubscription, parseFreeHandles } from "../app/lib/plan.js";

const sub = (status, handle, amount, type = "AppRecurringPricing") => ({
  status,
  lineItems: [
    {
      plan: {
        pricingDetails:
          type === "AppRecurringPricing"
            ? { __typename: type, planHandle: handle, price: { amount } }
            : { __typename: type },
      },
    },
  ],
});

// Exact shape Shopify returned for a dev store on the paid plan (price 0.0!).
const REAL_DEV_STORE_PAID = [
  {
    id: "gid://shopify/AppSubscription/75944722541",
    name: "Grow",
    status: "ACTIVE",
    test: false,
    trialDays: 0,
    lineItems: [
      {
        plan: {
          pricingDetails: {
            __typename: "AppRecurringPricing",
            planHandle: "grow",
            interval: "EVERY_30_DAYS",
            price: { amount: "0.0", currencyCode: "USD" },
            discount: null,
          },
        },
      },
    ],
  },
];

test("real dev-store paid plan (grow, price 0.0) is Premium", () => {
  assert.equal(hasPaidSubscription(REAL_DEV_STORE_PAID), true);
});
test("free plan with an ACTIVE $0 subscription (basic) is NOT Premium", () => {
  assert.equal(hasPaidSubscription([sub("ACTIVE", "basic", "0.0")]), false);
});
test("handle match is case-insensitive", () => {
  assert.equal(hasPaidSubscription([sub("ACTIVE", "Basic", "0.0")]), false);
});
test("no subscription at all is free", () => {
  assert.equal(hasPaidSubscription([]), false);
  assert.equal(hasPaidSubscription(null), false);
  assert.equal(hasPaidSubscription(undefined), false);
});
test("cancelled / pending / expired paid plans are not Premium", () => {
  for (const status of ["CANCELLED", "PENDING", "DECLINED", "EXPIRED", "FROZEN"]) {
    assert.equal(hasPaidSubscription([sub(status, "grow", "5.0")]), false, status);
  }
});
test("a renamed paid plan (any non-free handle) is still Premium", () => {
  assert.equal(hasPaidSubscription([sub("ACTIVE", "premium", "5.0")]), true);
  assert.equal(hasPaidSubscription([sub("ACTIVE", "premium", "0.0")]), true);
});
test("paid plan listed next to a free one is Premium", () => {
  assert.equal(
    hasPaidSubscription([sub("ACTIVE", "basic", "0.0"), sub("ACTIVE", "grow", "5.0")]),
    true,
  );
});
test("no handle: falls back to the base price", () => {
  assert.equal(hasPaidSubscription([sub("ACTIVE", null, "5.0")]), true);
  assert.equal(hasPaidSubscription([sub("ACTIVE", null, "0.0")]), false);
});
test("usage-only and malformed data never crash and are free", () => {
  assert.equal(hasPaidSubscription([sub("ACTIVE", null, null, "AppUsagePricing")]), false);
  assert.equal(hasPaidSubscription([{ status: "ACTIVE" }]), false);
  assert.equal(hasPaidSubscription([{ status: "ACTIVE", lineItems: [{}] }]), false);
  assert.equal(hasPaidSubscription([null]), false);
});
test("custom free handles via FREE_PLAN_HANDLES", () => {
  assert.deepEqual(parseFreeHandles(" Basic , starter "), ["basic", "starter"]);
  assert.deepEqual(parseFreeHandles(""), ["basic"]);
  assert.deepEqual(parseFreeHandles(undefined), ["basic"]);
  assert.equal(hasPaidSubscription([sub("ACTIVE", "starter", "0.0")], ["basic", "starter"]), false);
});
