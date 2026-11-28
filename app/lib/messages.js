/**
 * Smart Messages helpers for the admin (chips + example preview).
 * The storefront has its own resolver in extensions/.../whatsapp-button.js —
 * keep `tidy` and the variable names in sync.
 */

export const VARIABLE_META = {
  product_name: { label: "Product name", sample: "Rose Lipstick" },
  price: { label: "Price", sample: "$29.00" },
  product_url: { label: "Product link", sample: "https://yourstore.com/products/rose-lipstick" },
  variant: { label: "Variant", sample: "Matte Red" },
  cart_total: { label: "Cart total", sample: "$87.00" },
};

export const DEFAULT_EXAMPLE = "Hi, I'm interested in {product_name} ({variant}) – {price}";

/** Clean up spacing/punctuation left behind after variables are removed. */
export function tidy(text) {
  return text
    .replace(/\(\s*\)/g, "")
    .replace(/\[\s*\]/g, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/([,;:])(\s*[,;:])+/g, "$1")
    .replace(/(^|\s)[-–—]\s*(?=$|[,.;:!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s,;:–—-]+$/g, "")
    .replace(/^[\s,;:–—-]+/, "")
    .trim();
}

const PRODUCT_VARS = /\{(product_name|price|product_url|variant)\}/;

/** True when the message has no product variables, so details are added automatically. */
export const autoAddsProduct = (template) => !PRODUCT_VARS.test(template);

/** Same as productSummary() in the storefront script. */
export function productSummary(vals) {
  if (!vals.product_name) return "";
  const lines = [vals.product_name + (vals.variant ? ` (${vals.variant})` : "")];
  if (vals.price) lines.push(vals.price);
  if (vals.product_url) lines.push(vals.product_url);
  return lines.join("\n");
}

/** Fill variables with sample values, as a shopper on a product page would see. */
export function renderExample(template) {
  const filled = tidy(
    template.replace(/\{([a-z_]+)\}/g, (m, name) =>
      VARIABLE_META[name] ? VARIABLE_META[name].sample : m,
    ),
  );
  if (!autoAddsProduct(template)) return filled;
  const samples = Object.fromEntries(
    Object.entries(VARIABLE_META).map(([k, v]) => [k, v.sample]),
  );
  const summary = productSummary(samples);
  return filled ? `${filled}\n\n${summary}` : summary;
}

/** Remove every {variable} (what the Free plan sends). */
export function stripVariables(template) {
  return tidy(template.replace(/{[a-z_]+}/g, ""));
}

/** Insert `token` at `pos` (or the end when the cursor is unknown). */
export function insertAt(text, token, pos) {
  const at = typeof pos === "number" && pos >= 0 && pos <= text.length ? pos : text.length;
  const before = text.slice(0, at);
  const after = text.slice(at);
  const space = before && !/\s$/.test(before) ? " " : "";
  return { text: before + space + token + after, cursor: (before + space + token).length };
}
