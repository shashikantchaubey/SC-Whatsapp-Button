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

/** Fill variables with sample values, as a shopper on a product page would see. */
export function renderExample(template) {
  const filled = template.replace(/\{([a-z_]+)\}/g, (m, name) =>
    VARIABLE_META[name] ? VARIABLE_META[name].sample : m,
  );
  return tidy(filled);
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
