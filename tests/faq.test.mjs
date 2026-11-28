import { test } from "node:test";
import assert from "node:assert/strict";
import { FAQ_DEFAULTS, availableFaqs, publicFaqConfig, sanitizeFaqConfig } from "../app/lib/faq.js";
import { faqWhatsAppUrl } from "../extensions/whatsapp-button/assets/whatsapp-faq.js";

const faq = (id, patch = {}) => ({
  id: `550e8400-e29b-41d4-a716-${String(id).padStart(12, "0")}`,
  question: `Question ${id}`, answer: `Answer ${id}`, active: true, message: "", page: "", ...patch,
});
const settings = (faqs, patch = {}) => ({ ...FAQ_DEFAULTS, enabled: true, mode: "menu", faqs, ...patch });

test("Free counts inactive saved FAQs and rejects a third FAQ; Premium permits more", () => {
  const draft = settings([faq(1), faq(2, { active: false }), faq(3)]);
  assert.throws(() => sanitizeFaqConfig(draft), /2 saved FAQs/);
  assert.equal(sanitizeFaqConfig(draft, FAQ_DEFAULTS, true).faqs.length, 3);
  assert.equal(sanitizeFaqConfig(settings(draft.faqs.slice(0, 2))).faqs.length, 2);
});

test("Downgrades retain all saved records and Premium appearance while exposing only the first two enabled", () => {
  const saved = sanitizeFaqConfig(settings([faq(1), faq(2), faq(3), faq(4, { active: false })], {
    advanced: { ...FAQ_DEFAULTS.advanced, hideBranding: true, avatar: "https://example.com/avatar.png" },
  }), FAQ_DEFAULTS, true);
  const edited = sanitizeFaqConfig(settings([
    { ...faq(1), active: false }, faq(3, { answer: "Updated" }), faq(2),
    faq(4, { answer: "Should remain locked", active: false }),
  ]), saved);
  assert.equal(edited.faqs.length, 4);
  assert.deepEqual(availableFaqs(edited.faqs, false).map(({ id }) => id), [faq(3).id, faq(2).id]);
  assert.equal(edited.faqs[3].answer, "Answer 4");
  assert.equal(edited.advanced.hideBranding, true);
  assert.equal(publicFaqConfig(edited, false).advanced.hideBranding, false);
  assert.equal(publicFaqConfig(edited, false).advanced.avatar, "");
  assert.equal(publicFaqConfig(edited, true).advanced.avatar, "https://example.com/avatar.png");
});

test("Premium page targeting filters published records; Free ignores saved targeting restrictions", () => {
  const saved = sanitizeFaqConfig(settings([faq(1, { page: "/" }), faq(2, { page: "/products/item" })]), FAQ_DEFAULTS, true);
  assert.deepEqual(publicFaqConfig(saved, true, "/").faqs.map(({ id }) => id), [faq(1).id]);
  assert.deepEqual(publicFaqConfig(saved, true, "/products/item").faqs.map(({ id }) => id), [faq(2).id]);
  assert.equal(publicFaqConfig(saved, false, "/pages/contact").faqs.length, 2);
  assert.throws(() => sanitizeFaqConfig(settings([faq(3, { page: "https://example.com/" })]), saved, true), /page path/);
});

test("FAQ WhatsApp URLs encode text and substitute all placeholders", () => {
  const context = {
    shop_name: "Shop & Co", product_title: "Tote", product_url: "https://shop.example/products/tote",
    page_url: "https://shop.example/products/tote?variant=1",
  };
  const link = new URL(faqWhatsAppUrl("+91 98765 43210",
    "{{shop_name}} · {{product_title}} {{product_url}}\n{{page_url}}\n{{faq_question}} {{faq_answer}}",
    context, { question: "Stock?", answer: "Available!" }));
  assert.equal(link.pathname, "/919876543210");
  assert.equal(link.searchParams.get("text"), "Shop & Co · Tote https://shop.example/products/tote\nhttps://shop.example/products/tote?variant=1\nStock? Available!");
  assert.equal(faqWhatsAppUrl("invalid", "Hello", context), "");
});
