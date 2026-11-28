import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../app/lib/settings.js";

test("free order edits preserve previously saved Premium fields and labels", () => {
  const existing = S.withDefaults({ order: {
    fields: ["product_name", "sku"], fieldLabels: { sku: "Stock code" },
  } });
  const order = { fields: ["price", "variant"], fieldLabels: { price: "Amount", sku: "Changed" } };
  const free = S.sanitizeSettings({ order }, { plan: "free", existing });
  assert.deepEqual(free.order.fields, ["price", "sku"]);
  assert.deepEqual(free.order.fieldLabels, { price: "Amount", sku: "Stock code" });
  const premium = S.sanitizeSettings({ order }, { plan: "premium", existing });
  assert.deepEqual(premium.order.fields, ["variant", "price"]);
  assert.deepEqual(premium.order.fieldLabels, { price: "Amount", sku: "Changed" });
});

// Stored metafield as it looks for a real shop (free plan copy, Premium live).
const stored = {
  v: 1, enabled: true, plan: "free", countryCode: "91", phone: "8920459525",
  waNumber: "918920459525", icon: "outline", size: "medium", label: "",
  message: "Hi! I have a question about your store.", showDesktop: true, showMobile: true,
  position: {
    desktop: { preset: "bottom-right", custom: true, bottom: 20, side: 20 },
    mobile: { preset: "bottom-right", custom: false, bottom: 20, side: 20 },
  },
  fallbackMessage: "", primaryLocale: "en", translations: {},
};
const existing = S.withDefaults(stored);
const initial = { ...existing, plan: "premium" };

// Mirrors the page: save -> server returns sanitized settings -> page adopts them.
function save(form, plan = "premium", primaryLocale = "en") {
  const savedByServer = S.sanitizeSettings({ ...form, primaryLocale }, { plan, existing });
  return { saved: savedByServer, form: { ...savedByServer, plan: form.plan } };
}

test("nothing is dirty right after load", () => {
  assert.equal(S.isDirty(initial, initial), false);
});
test("REGRESSION: not dirty right after a successful save", () => {
  const edited = { ...initial, message: "Hi! {product_name} {price} {variant} {cart_total}" };
  const { saved, form } = save(edited);
  assert.equal(S.isDirty(form, saved), false);
});
test("editing after a save is dirty again, and discarding clears it", () => {
  const { saved, form } = save({ ...initial, label: "Chat" });
  assert.equal(S.isDirty({ ...form, label: "Chat now" }, saved), true);
  assert.equal(S.isDirty(saved, saved), false);
});
test("key order does not matter", () => {
  const reordered = Object.fromEntries(Object.entries(initial).reverse());
  assert.equal(S.isDirty(reordered, initial), false);
});
test("plan and onboarding flags are server-only and never make the form dirty", () => {
  assert.equal(S.isDirty({ ...initial, plan: "free" }, initial), false);
  assert.equal(S.isDirty({ ...initial, onboardingDismissed: true }, initial), false);
});
test("empty translation rows are ignored, real ones count", () => {
  const withEmpty = { ...initial, translations: { fr: { message: "", label: "" } } };
  assert.equal(S.isDirty(withEmpty, initial), false);
  const withText = { ...initial, translations: { fr: { message: "Salut", label: "" } } };
  assert.equal(S.isDirty(withText, initial), true);
});
test("saving with a different store primary language settles to not dirty", () => {
  const { saved, form } = save({ ...initial, message: "x" }, "premium", "hi");
  assert.equal(saved.primaryLocale, "hi");
  assert.equal(S.isDirty(form, saved), false);
});
test("every real field edit is detected", () => {
  const base = initial;
  const edits = [
    { enabled: false }, { icon: "dark" }, { size: "large" }, { label: "Hi" },
    { message: "other" }, { phone: "9999999999" }, { countryCode: "1" },
    { showMobile: false }, { fallbackMessage: "home" },
    { position: { ...base.position, desktop: { ...base.position.desktop, bottom: 40 } } },
    { position: { ...base.position, mobile: { ...base.position.mobile, preset: "bottom-left" } } },
  ];
  for (const e of edits) assert.equal(S.isDirty({ ...base, ...e }, base), true, JSON.stringify(e));
});
