import { sanitizeButtonAppearance } from "./button-appearance.js";

export const FAQ_LIMIT = 2;
export const FAQ_ADVANCED = {
  avatar: "", headerColor: "#075e54", background: "#f3f7f5",
  customerColor: "#dcf8c6", assistantColor: "#ffffff",
  width: 360, radius: 16, spacing: 12, speed: 18, hideBranding: false,
};
export const FAQ_DEFAULTS = {
  enabled: true, mode: "menu", name: "", welcome: "Hi there! 👋 How can we help you today?",
  followUp: "Still need help?", whatsappLabel: "Chat on WhatsApp", faqLabel: "Quick Answers",
  color: "#087b58", position: "inherit", size: "inherit", advanced: FAQ_ADVANCED, faqs: [],
  appearance: sanitizeButtonAppearance(),
};
export const FAQ_ID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const clean = (value, max, fallback = "") => typeof value === "string" ? value.trim().slice(0, max) : fallback;
const color = (value, fallback) => /^#[\da-f]{6}$/i.test(value ?? "") ? value : fallback;
const option = (value, options, fallback) => options.includes(value) ? value : fallback;
const bounded = (value, min, max, fallback) => {
  if (value === "" || value == null) return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : fallback;
};
function httpsUrl(value) {
  try {
    const url = new URL(clean(value, 600));
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

export function availableFaqs(faqs, premium) {
  const active = faqs.filter((faq) => faq.active);
  return premium ? active : active.slice(0, FAQ_LIMIT);
}

export function sanitizeFaqConfig(input, saved = FAQ_DEFAULTS, premium = false) {
  if (!input || typeof input !== "object" || !Array.isArray(input.faqs)) throw new Error("Submit a valid FAQ list.");
  const existing = new Map(saved.faqs.map((faq) => [faq.id, faq]));
  const seen = new Set();
  if (!premium && input.faqs.length > FAQ_LIMIT && input.faqs.some((faq) => !existing.has(faq?.id))) {
    throw new Error("Free supports 2 saved FAQs. Delete an FAQ or upgrade to add more.");
  }
  const selected = new Set(availableFaqs(input.faqs.filter(Boolean), premium).map(({ id }) => id));
  const faqs = input.faqs.map((item) => {
    if (typeof item?.id !== "string" || !FAQ_ID.test(item.id) || seen.has(item.id)) throw new Error("Each FAQ needs a unique ID.");
    seen.add(item.id);
    const previous = existing.get(item.id);
    const locked = !premium && input.faqs.length > FAQ_LIMIT && !selected.has(item.id) && previous;
    const question = clean(locked ? previous.question : item.question, 160);
    const answer = clean(locked ? previous.answer : item.answer, 3000);
    if (!question || !answer) throw new Error("Enter a question and answer for every FAQ.");
    const page = premium ? clean(item.page, 300).replace(/[?#].*$/, "") : previous?.page ?? "";
    if (premium && page && !/^\/(?!\/)[^\s]*$/.test(page)) throw new Error("Enter a page path beginning with /.");
    return {
      id: item.id, question, answer, active: item.active === true,
      message: clean(locked ? previous.message : item.message, 1000),
      page,
    };
  });
  const a = input.advanced ?? {};
  const d = FAQ_ADVANCED;
  return {
    enabled: input.enabled === true,
    mode: "menu",
    name: clean(input.name, 60), welcome: clean(input.welcome, 500, FAQ_DEFAULTS.welcome),
    followUp: clean(input.followUp, 240, FAQ_DEFAULTS.followUp),
    whatsappLabel: clean(input.whatsappLabel, 40) || FAQ_DEFAULTS.whatsappLabel,
    faqLabel: clean(input.faqLabel, 40) || FAQ_DEFAULTS.faqLabel,
    color: color(input.color, FAQ_DEFAULTS.color),
    position: option(input.position, ["inherit", "bottom-left", "bottom-right"], "inherit"),
    size: option(input.size, ["inherit", "small", "medium", "large"], "inherit"),
    appearance: sanitizeButtonAppearance(input.appearance ?? saved.appearance),
    advanced: premium ? {
      avatar: httpsUrl(a.avatar), headerColor: color(a.headerColor, d.headerColor),
      background: color(a.background, d.background), customerColor: color(a.customerColor, d.customerColor),
      assistantColor: color(a.assistantColor, d.assistantColor),
      width: bounded(a.width, 280, 520, d.width), radius: bounded(a.radius, 0, 32, d.radius),
      spacing: bounded(a.spacing, 6, 24, d.spacing), speed: bounded(a.speed, 0, 75, d.speed),
      hideBranding: a.hideBranding === true,
    } : saved.advanced ?? d,
    faqs,
  };
}

export function publicFaqConfig(config, premium, path = "/") {
  const faqs = availableFaqs(config.faqs, premium)
    .filter(({ page }) => !premium || !page || path === page)
    .map(({ id, question, answer, message }) => ({ id, question, answer, message }));
  return {
    ...config,
    advanced: premium ? config.advanced : { ...FAQ_ADVANCED, headerColor: config.color },
    faqs,
  };
}
