// End-to-end test of the storefront button WITHOUT a browser or a store:
//   1. render the real theme app embed (blocks/whatsapp-button.liquid) with
//      liquidjs, using the stored settings and a sample product,
//   2. run the real assets/whatsapp-button.js against that exact output,
//   3. check what message WhatsApp would receive when the button is clicked.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Liquid } from "liquidjs";

const EXT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../extensions/whatsapp-button");
const read = (p) => fs.readFileSync(path.join(EXT, p), "utf8");
const BLOCK = read("blocks/whatsapp-button.liquid").replace(/\{% schema %\}[\s\S]*\{% endschema %\}/, "");
const SCRIPT = read("assets/whatsapp-button.js");
const ORDER_BLOCK = read("blocks/whatsapp-order.liquid").replace(/\{% schema %\}[\s\S]*\{% endschema %\}/, "");
const ORDER_SCRIPT = read("assets/whatsapp-order.js");
const TRACKING_SCRIPT = read("assets/whatsapp-analytics.js");

const engine = new Liquid({ root: [path.join(EXT, "snippets")], extname: ".liquid", jsTruthy: false });
engine.registerFilter("t", (k) => ({ aria_label: "Chat with us on WhatsApp", opens_new_tab: "(opens in a new tab)" }[k] ?? k));
engine.registerFilter("asset_url", (f) => `https://cdn.example/${f}`);
engine.registerFilter("stylesheet_tag", (u) => `<link rel="stylesheet" href="${u}">`);
engine.registerFilter("money", (c) => `$${(Number(c) / 100).toFixed(2)}`);
engine.registerFilter("money_with_currency", (c) => `$${(Number(c) / 100).toFixed(2)} USD`);
engine.registerFilter("handle", (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-"));

const BASE_CFG = {
  v: 1, enabled: true, plan: "premium", countryCode: "91", phone: "8920459525", waNumber: "918920459525",
  icon: "rounded", size: "medium", label: "",
  message: "Hi! I have a question about your store. {product_name} {price} {variant}",
  showDesktop: true, showMobile: true,
  position: {
    desktop: { preset: "bottom-right", custom: true, bottom: 20, side: 20 },
    mobile: { preset: "bottom-right", custom: false, bottom: 20, side: 20 },
  },
  fallbackMessage: "", primaryLocale: "en", translations: {},
};
const LIQUID_PRODUCT = {
  title: "Rose Lipstick", url: "/products/rose-lipstick",
  selected_or_first_available_variant: { id: 222 },
  variants: [{ id: 111, title: "Pink", price: 49900 }, { id: 222, title: "Matte Red", price: 54900 }],
};
const AJAX_PRODUCT = {
  title: "Rose Lipstick", handle: "rose-lipstick",
  variants: [
    { id: 111, title: "Pink", price: 49900, available: true },
    { id: 222, title: "Matte Red", price: 54900, available: true },
  ],
};

test("order app block renders on product pages and honors the selected message fields", async () => {
  const order = { enabled: true, label: "Order now", message: "I'd like to order.", fields: ["product_name", "price"] };
  const product = { ...LIQUID_PRODUCT, selected_or_first_available_variant: LIQUID_PRODUCT.variants[1] };
  const context = {
    app: { metafields: { whatsapp_button: { settings: { value: { ...BASE_CFG, enabled: false, order } } } } },
    product,
    request: { origin: "https://shop.example.com" },
    template: { name: "product" },
  };
  const html = await engine.parseAndRender(ORDER_BLOCK, context);
  const href = html.match(/href="(https:\/\/wa\.me\/[^"]+)"/)?.[1];
  assert.ok(href);
  assert.match(html, /Order now/);
  assert.equal(new URL(href).searchParams.get("text"),
    "I'd like to order.\norder_product: Rose Lipstick\norder_price: $549.00 USD");
  const onHome = await engine.parseAndRender(ORDER_BLOCK, { ...context, template: { name: "index" } });
  assert.doesNotMatch(onHome, /data-wa-order-link/);
});

test("order click uses the live product form variant and quantity, and skips unchecked fields", () => {
  let clickOrder;
  const form = {
    id: "product-form",
    closest: () => ({ dataset: { url: "/products/rose-lipstick" } }),
    elements: { namedItem: (name) => ({ value: name === "id" ? "111" : "3" }) },
  };
  const link = {
    dataset: {
      number: BASE_CFG.waNumber, product: "https://shop.example.com/products/rose-lipstick",
      selected: "222", fields: "variant,quantity,product_url", defaultVariant: "false",
      message: "Order please", labelVariant: "Variant", labelQuantity: "Quantity", labelProductUrl: "Link",
    },
    closest: (selector) => selector === ".shopify-section" ? { contains: () => true } : {
      querySelector: () => ({ content: { querySelector: (selector) =>
        selector === '[data-id="111"]' ? { dataset: { title: "Pink", price: "$499.00" } } : null } }),
    },
  };
  const doc = {
    querySelectorAll: () => [form],
    addEventListener: (_, handler) => { clickOrder = handler; },
  };
  const location = new URL("https://shop.example.com/products/rose-lipstick?variant=222");
  new Function("document", "location", ORDER_SCRIPT)(doc, location);
  clickOrder({ target: { closest: () => link } });
  assert.equal(new URL(link.href).searchParams.get("text"),
    "Order please\nVariant: Pink\nQuantity: 3\nLink: https://shop.example.com/products/rose-lipstick?variant=111");
});

test("order storefront applies the current plan and merchant line labels", async () => {
  const selected = { ...LIQUID_PRODUCT.variants[1], sku: "RED-222" };
  const order = {
    enabled: true, message: "Order", fields: ["product_name", "variant", "sku"],
    fieldLabels: { product_name: "Item", variant: "Shade", sku: "Code" },
  };
  async function render(plan) {
    const html = await engine.parseAndRender(ORDER_BLOCK, {
      app: { metafields: { whatsapp_button: { settings: { value: { ...BASE_CFG, plan, order } } } } },
      product: { ...LIQUID_PRODUCT, selected_or_first_available_variant: selected },
      request: { origin: "https://shop.example.com" },
      template: { name: "product" },
    });
    return { html, text: new URL(html.match(/href="(https:\/\/wa\.me\/[^"]+)"/)[1]).searchParams.get("text") };
  }
  const free = await render("free");
  assert.equal(free.text, "Order\nItem: Rose Lipstick");
  assert.match(free.html, /data-fields="product_name"/);
  assert.match(free.html, /data-label-product-name="Item"/);
  assert.doesNotMatch(free.html, /RED-222|data-sku=/);
  assert.match(free.html, /wa-bubbles/);
  const premium = await render("premium");
  assert.equal(premium.text, "Order\nItem: Rose Lipstick\nShade: Matte Red\nCode: RED-222");
  assert.match(premium.html, /data-fields="product_name,variant,sku"/);
});

test("storefront collection respects Shopify analytics and marketing permissions", () => {
  const listeners = {};
  const requests = [];
  let allowed = false;
  let marketing = false;
  function storage() {
    const values = new Map();
    return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
  }
  const window = { Shopify: { customerPrivacy: {
    analyticsProcessingAllowed: () => allowed, marketingAllowed: () => marketing,
  } } };
  const doc = { addEventListener: (event, callback) => { listeners[event] = callback; } };
  const fetch = (path, options) => { requests.push([path, JSON.parse(options.body)]); return Promise.resolve(); };
  const location = new URL("https://shop.example.com/?utm_source=newsletter&utm_campaign=launch");
  const clickOrder = () => listeners.click({ target: { closest: () => ({ dataset: { waEvent: "order" } }) } });
  new Function("window", "document", "localStorage", "sessionStorage", "location", "fetch", "matchMedia", TRACKING_SCRIPT)(
    window, doc, storage(), storage(), location, fetch, () => ({ matches: true }),
  );
  clickOrder();
  assert.equal(requests.length, 0);
  allowed = true;
  listeners.visitorConsentCollected();
  clickOrder();
  assert.deepEqual(requests.map(([, row]) => row.event), ["visit", "order"]);
  assert.equal(requests[1][1].source, undefined);
  marketing = true;
  clickOrder();
  assert.equal(requests[2][0], "/apps/wa-button-events");
  assert.equal(requests[2][1].source, "newsletter");
  assert.equal(requests[2][1].campaign, "launch");
  assert.equal(requests[2][1].device, "mobile");
  assert.equal(requests[2][1].visitor, requests[0][1].visitor);
});

test("analytics is opt-in and excluded from the theme editor", async () => {
  const render = (analyticsEnabled, designMode) => engine.parseAndRender(BLOCK, {
    app: { metafields: { whatsapp_button: { settings: {
      value: { ...BASE_CFG, plan: "free", enabled: false, analyticsEnabled },
    } } } },
    request: { design_mode: designMode },
  });
  assert.match(await render(true, false), /whatsapp-analytics\.js/);
  assert.doesNotMatch(await render(false, false), /whatsapp-analytics\.js/);
  assert.doesNotMatch(await render(true, true), /whatsapp-analytics\.js/);
});

test("the existing chat launcher opens a support menu only when FAQs are enabled", async () => {
  const render = (faqLaunch) => engine.parseAndRender(BLOCK, {
    app: { metafields: { whatsapp_button: {
      settings: { value: { ...BASE_CFG, plan: "free" } }, faq_launch: { value: faqLaunch },
    } } },
    block: { settings: {} }, shop: { name: "Sample Store" },
    request: { origin: "https://shop.example.com", page_type: "product" },
    product: LIQUID_PRODUCT,
  });
  assert.doesNotMatch(await render(undefined), /whatsapp-faq\.js|data-faq-mode/);
  assert.doesNotMatch(await render({ enabled: false, mode: "menu" }), /whatsapp-faq\.js|data-faq-mode/);
  const html = await render({ enabled: true, mode: "menu" });
  assert.match(html, /data-faq-mode="menu"/);
  assert.equal((html.match(/id="wa-chat-button"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /id="wa-faq-button"/);
  assert.match(html, /data-faq-shop="Sample Store"/);
  assert.match(html, /<script type="module" src="https:\/\/cdn\.example\/whatsapp-faq\.js"/);
});

test("the floating launcher applies uploaded SVG, color, radius, and disabled bubbles", async () => {
  const result = await click({ cfg: { plan: "free", appearance: {
    color: "#ffffff", ink: "#172932", radius: 0, bubbles: false,
    svg: '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0L2 2"/></svg>',
  } } });
  assert.match(result.html, /--wa-bg:#ffffff;--wa-fg:#172932;--wa-custom-radius:0px/);
  assert.match(result.html, /src="data:image\/svg\+xml,%3Csvg/);
  assert.doesNotMatch(result.html, /class="wa-bubbles"/);
});

/**
 * @param {object} o
 *  cfg: settings overrides | page: "product"|"index" | path | search | locale
 *  hideProduct: theme does not expose `product` to app embeds
 *  cart: /cart.js response
 */
async function click(o = {}) {
  const cfg = { ...BASE_CFG, ...(o.cfg ?? {}) };
  const page = o.page ?? "product";
  const html = await engine.parseAndRender(BLOCK, {
    app: { metafields: { whatsapp_button: { settings: { value: cfg } } } },
    block: { settings: { extra_bottom: 0, z_index: 999 } },
    request: { locale: { iso_code: o.locale ?? "en" }, origin: "https://shop.example.com", page_type: page },
    shop: { money_format: "Rs. {{amount_no_decimals}}", currency: "INR" },
    ...(page === "product" && !o.hideProduct ? { product: LIQUID_PRODUCT } : {}),
  });

  const anchor = html.match(/<a\s[\s\S]*?<\/a>/)?.[0] ?? null;
  const attr = (n) => anchor?.match(new RegExp(`${n}="([^"]*)"`))?.[1];
  const result = { html, rendered: !!anchor, href: anchor ? decodeURIComponent(attr("href")) : null, jsLoaded: /whatsapp-button\.js/.test(html) };
  if (!result.jsLoaded) return result; // free plan: plain link only, no JavaScript

  const block = (id) => {
    const m = html.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`));
    return m ? JSON.parse(m[1]) : undefined; // throws if the generated JSON is invalid
  };
  const data = { "wa-chat-data": block("wa-chat-data"), "wa-product-data": block("wa-product-data"), "wa-shop-data": block("wa-shop-data") };
  result.hasProductData = data["wa-product-data"] !== undefined;

  let onClick;
  const btn = { getAttribute: (k) => attr(k), addEventListener: (_, f) => (onClick = f) };
  const doc = {
    getElementById: (id) => (id === "wa-chat-button" ? btn : data[id] !== undefined ? { textContent: JSON.stringify(data[id]) } : null),
    querySelector: () => null, documentElement: { lang: "en" }, createElement: () => ({ style: {} }), body: { appendChild() {} },
  };
  const opened = [];
  const tab = { location: { href: "" } };
  const win = {
    location: { search: o.search ?? "", pathname: o.path ?? (page === "product" ? "/products/rose-lipstick" : "/"), origin: "https://shop.example.com", href: "" },
    open: (u) => { opened.push(u); return u === "about:blank" ? tab : {}; },
  };
  const fetchStub = async (u) =>
    u.includes("/products/") && u.endsWith(".js") ? { ok: true, json: async () => AJAX_PRODUCT }
    : u.includes("/cart.js") ? { ok: true, json: async () => o.cart ?? { item_count: 0 } }
    : { ok: false, json: async () => ({}) };
  new Function("document", "window", "fetch", "URLSearchParams", "Intl", SCRIPT)(doc, win, fetchStub, URLSearchParams, Intl);
  assert.ok(onClick, "the script must attach a click handler");
  onClick({ preventDefault() {} });
  await new Promise((r) => setTimeout(r, 40));
  const finalUrl = opened[0] === "about:blank" ? tab.location.href : opened[0];
  result.message = finalUrl ? decodeURIComponent(finalUrl.split("text=")[1] ?? "") : null;
  result.opened = finalUrl;
  return result;
}

test("generated JSON blocks are valid and the button renders", async () => {
  const r = await click({ search: "?variant=111" });
  assert.equal(r.rendered, true);
  assert.equal(r.jsLoaded, true);
  assert.equal(r.hasProductData, true);
});
test("Premium, product page: name, price and variant are filled in", async () => {
  const r = await click({ search: "?variant=111" });
  assert.equal(r.message, "Hi! I have a question about your store. Rose Lipstick $499.00 Pink");
});
test("Premium, product page: the selected variant's price follows ?variant=", async () => {
  const r = await click({ search: "?variant=222" });
  assert.equal(r.message, "Hi! I have a question about your store. Rose Lipstick $549.00 Matte Red");
});
test("REGRESSION: theme hides `product` from the embed -> filled from /products/<handle>.js", async () => {
  const r = await click({ hideProduct: true, search: "?variant=111" });
  assert.equal(r.hasProductData, false);
  assert.equal(r.message, "Hi! I have a question about your store. Rose Lipstick Rs. 499 Pink");
});
test("hidden product + locale-prefixed store path still works", async () => {
  const r = await click({ hideProduct: true, path: "/fr/products/rose-lipstick" });
  assert.match(r.message, /Rose Lipstick/);
});
test("Premium, product page, message WITHOUT variables: product details are added", async () => {
  const r = await click({ cfg: { message: "Hi! I have a question about your store." }, search: "?variant=111" });
  assert.equal(
    r.message,
    "Hi! I have a question about your store.\n\nRose Lipstick (Pink)\n$499.00\nhttps://shop.example.com/products/rose-lipstick?variant=111",
  );
});
test("Premium, hidden product + no variables: details still added from /products/<handle>.js", async () => {
  const r = await click({ hideProduct: true, cfg: { message: "Hi!" }, search: "?variant=222" });
  assert.equal(r.message, "Hi!\n\nRose Lipstick (Matte Red)\nRs. 549\nhttps://shop.example.com/products/rose-lipstick?variant=222");
});
test("home page with no variables: nothing is added", async () => {
  const r = await click({ page: "index", cfg: { message: "Hi!" } });
  assert.equal(r.message, "Hi!");
});
test("home page: variables are removed cleanly", async () => {
  const r = await click({ page: "index" });
  assert.equal(r.message, "Hi! I have a question about your store.");
});
test("home page uses the non-product message when set", async () => {
  const r = await click({ page: "index", cfg: { fallbackMessage: "Hello! Need help?" } });
  assert.equal(r.message, "Hello! Need help?");
});
test("cart total is read at click time", async () => {
  const r = await click({
    cfg: { message: "Order {cart_total} for {product_name}" },
    cart: { item_count: 2, total_price: 1234500, currency: "INR" },
  });
  assert.equal(r.message, "Order Rs. 12,345 for Rose Lipstick");
});
test("language: a translation is used for that locale", async () => {
  const r = await click({ locale: "fr", cfg: { translations: { fr: { message: "Salut, {product_name}", label: "" } } } });
  assert.equal(r.message, "Salut, Rose Lipstick");
});
test("language: missing translation falls back to the main message", async () => {
  const r = await click({ locale: "de" });
  assert.match(r.message, /Rose Lipstick/);
});
test("FREE plan: no JavaScript, plain link with variables removed", async () => {
  const r = await click({ cfg: { plan: "free" } });
  assert.equal(r.rendered, true);
  assert.equal(r.jsLoaded, false);
  assert.equal(r.href, "https://wa.me/918920459525?text=Hi! I have a question about your store.");
});
test("disabled or number-less settings render nothing", async () => {
  assert.equal((await click({ cfg: { enabled: false } })).rendered, false);
  assert.equal((await click({ cfg: { waNumber: "" } })).rendered, false);
});
