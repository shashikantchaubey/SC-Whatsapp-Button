/**
 * Settings data model for the WhatsApp button.
 *
 * Shared by the admin UI (live preview, validation) and the server (save).
 * Stored as ONE json metafield on the AppInstallation so the theme app embed
 * can read it from Liquid via `app.metafields.whatsapp_button.settings`
 * with zero API calls from the storefront.
 */

import { sanitizeButtonAppearance } from "./button-appearance.js";

export const METAFIELD_NAMESPACE = "whatsapp_button";
export const METAFIELD_KEY = "settings";
export const SETTINGS_VERSION = 1;

export const PLAN_FREE = "free";
export const PLAN_PREMIUM = "premium";

export const ICON_STYLES = [
  "classic", // green circle, white glyph
  "rounded", // green rounded square
  "outline", // white fill, green outline
  "white", // white circle, green glyph
  "dark", // dark circle, white glyph
  "minimal", // glyph only, no background
];
export const SIZES = ["small", "medium", "large"];
export const POSITION_PRESETS = ["bottom-right", "bottom-left"];

/** Variables available to premium "Smart Messages". */
export const MESSAGE_VARIABLES = [
  "product_name",
  "price",
  "product_url",
  "variant",
  "cart_total",
];

export const LIMITS = { message: 1000, label: 30, offset: 400 };
export const ORDER_FIELDS = [
  ["product_name", "Product name"],
  ["variant", "Variant"],
  ["quantity", "Quantity"],
  ["price", "Unit price"],
  ["product_url", "Product link"],
  ["sku", "SKU"],
];
export const PREMIUM_ORDER_FIELDS = ["variant", "sku"];
const defaultOrder = {
  enabled: false,
  label: "Order on WhatsApp",
  message: "Hi! I'd like to order this product.",
  fields: ["product_name", "variant", "quantity", "price", "product_url"],
  fieldLabels: {},
};

function sanitizeReviewUrl(value) {
  try {
    const url = new URL(str(value, 1000));
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

function sanitizeOrder(input, lockedOrder) {
  const fields = Array.isArray(input?.fields) ? input.fields : defaultOrder.fields;
  const fieldLabels = {};
  for (const [field] of ORDER_FIELDS) {
    const source = lockedOrder && PREMIUM_ORDER_FIELDS.includes(field) ? lockedOrder : input;
    const label = str(source?.fieldLabels?.[field], LIMITS.label).replace(/\s+/g, " ").trim();
    if (label) fieldLabels[field] = label;
  }
  return {
    enabled: bool(input?.enabled, false),
    label: str(input?.label ?? defaultOrder.label, LIMITS.label),
    message: str(input?.message ?? defaultOrder.message, LIMITS.message),
    fields: ORDER_FIELDS.map(([field]) => field).filter((field) =>
      lockedOrder && PREMIUM_ORDER_FIELDS.includes(field) ? lockedOrder.fields.includes(field) : fields.includes(field),
    ),
    fieldLabels,
  };
}

const defaultPosition = () => ({
  preset: "bottom-right",
  custom: false,
  bottom: 20,
  side: 20,
});

export const DEFAULT_SETTINGS = {
  v: SETTINGS_VERSION,
  enabled: true,
  plan: PLAN_FREE, // written only by the server (billing)
  onboardingDismissed: false, // written only via the "dismiss" action
  countryIso: "", // UI only: disambiguates shared dial codes (US/CA both +1)
  countryCode: "", // digits, e.g. "91"
  phone: "", // national number, digits only, e.g. "9876543210"
  waNumber: "", // countryCode + phone; what Liquid/JS use for wa.me
  icon: "classic",
  size: "medium",
  label: "",
  appearance: sanitizeButtonAppearance(),
  message: "Hi! I have a question about your store.",
  showDesktop: true,
  showMobile: true,
  position: { desktop: defaultPosition(), mobile: defaultPosition() },
  // ---- Premium (Smart Messages) ----
  fallbackMessage: "", // used on non-product pages
  primaryLocale: "en",
  // { "fr": { message: "...", label: "..." } } — primary locale uses top-level fields
  translations: {},
  analyticsEnabled: false,
  reviewUrl: "",
  order: defaultOrder,
};

const PREMIUM_FIELDS = ["fallbackMessage", "translations"];

const digits = (v) => String(v ?? "").replace(/\D/g, "");
const str = (v, max) => String(v ?? "").slice(0, max);
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
const bool = (v, fallback) => (typeof v === "boolean" ? v : fallback);
const px = (v, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), LIMITS.offset) : fallback;
};

/** E.164 allows max 15 digits total; country code is 1–3 digits. */
export function validatePhone(countryCode, phone) {
  const cc = digits(countryCode);
  const nn = digits(phone);
  if (!cc) return "Choose a country code.";
  if (!nn) return "Enter your WhatsApp number.";
  if (nn.startsWith("0")) return "Remove the leading 0 from your number.";
  if (nn.length < 6 || cc.length + nn.length > 15)
    return "That number doesn't look right. Check the length.";
  return null;
}

function sanitizePosition(input, fallback) {
  const p = input ?? {};
  return {
    preset: oneOf(p.preset, POSITION_PRESETS, fallback.preset),
    custom: bool(p.custom, fallback.custom),
    bottom: px(p.bottom, fallback.bottom),
    side: px(p.side, fallback.side),
  };
}

function sanitizeTranslations(input) {
  const out = {};
  if (!input || typeof input !== "object") return out;
  for (const [locale, t] of Object.entries(input)) {
    if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(locale)) continue;
    const message = str(t?.message, LIMITS.message);
    const label = str(t?.label, LIMITS.label);
    if (message || label) out[locale] = { message, label };
  }
  return out;
}

/**
 * Turn untrusted client input into a safe settings object.
 *
 * SERVER-SIDE PLAN GATING: `plan` is never read from `input`. Callers pass the
 * plan verified against Shopify billing. Premium fields from a free shop are
 * ignored and the previously stored values are kept untouched.
 */
export function sanitizeSettings(input, { plan, existing = DEFAULT_SETTINGS }) {
  const d = DEFAULT_SETTINGS;
  const i = input ?? {};
  const countryCode = digits(i.countryCode).slice(0, 3);
  const phone = digits(i.phone).slice(0, 14);

  const next = {
    v: SETTINGS_VERSION,
    enabled: bool(i.enabled, d.enabled),
    plan,
    onboardingDismissed: existing.onboardingDismissed === true,
    countryIso: /^[A-Z]{2}$/.test(i.countryIso) ? i.countryIso : "",
    countryCode,
    phone,
    waNumber: countryCode + phone,
    icon: oneOf(i.icon, ICON_STYLES, d.icon),
    size: oneOf(i.size, SIZES, d.size),
    label: str(i.label, LIMITS.label),
    appearance: sanitizeButtonAppearance(i.appearance ?? existing.appearance),
    message: str(i.message, LIMITS.message),
    showDesktop: bool(i.showDesktop, true),
    showMobile: bool(i.showMobile, true),
    position: {
      desktop: sanitizePosition(i.position?.desktop, defaultPosition()),
      mobile: sanitizePosition(i.position?.mobile, defaultPosition()),
    },
    primaryLocale: /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(i.primaryLocale)
      ? i.primaryLocale
      : existing.primaryLocale ?? d.primaryLocale,
    fallbackMessage: existing.fallbackMessage ?? "",
    translations: existing.translations ?? {},
    analyticsEnabled: bool(i.analyticsEnabled, existing.analyticsEnabled ?? false),
    reviewUrl: sanitizeReviewUrl(i.reviewUrl ?? existing.reviewUrl),
    order: sanitizeOrder(i.order ?? existing.order, plan === PLAN_FREE ? sanitizeOrder(existing.order) : null),
  };

  if (plan === PLAN_PREMIUM) {
    next.fallbackMessage = str(i.fallbackMessage, LIMITS.message);
    next.translations = sanitizeTranslations(i.translations);
  }
  return next;
}

/** Merge stored JSON over defaults (tolerates missing/older fields). */
export function withDefaults(stored) {
  const s = stored && typeof stored === "object" ? stored : {};
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    appearance: sanitizeButtonAppearance(s.appearance),
    position: {
      desktop: { ...defaultPosition(), ...s.position?.desktop },
      mobile: { ...defaultPosition(), ...s.position?.mobile },
    },
    translations: s.translations ?? {},
    order: sanitizeOrder(s.order),
  };
}

// ---- "Unsaved changes" detection ---------------------------------------------
// Compare the form with the last saved copy by VALUE. Comparing JSON.stringify
// output directly is wrong: after a save the server returns the same settings
// with a different key order and without empty translations, which made the
// page think there were still unsaved changes.
const SERVER_ONLY_FIELDS = ["plan", "onboardingDismissed"]; // never edited in the form

function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") {
    return Object.fromEntries(
      Object.keys(v)
        .sort()
        .map((k) => [k, sortKeys(v[k])]),
    );
  }
  return v;
}

function canonical(settings) {
  const o = { ...settings };
  for (const k of SERVER_ONLY_FIELDS) delete o[k];
  // Empty translation rows are dropped on save, so they don't count as changes.
  o.translations = Object.fromEntries(
    Object.entries(o.translations ?? {})
      .filter(([, t]) => t && (t.message || t.label))
      .map(([locale, t]) => [locale, { message: t.message || "", label: t.label || "" }]),
  );
  return sortKeys(o);
}

export function isDirty(form, saved) {
  return JSON.stringify(canonical(form)) !== JSON.stringify(canonical(saved));
}

export const isPremiumField = (name) => PREMIUM_FIELDS.includes(name);
