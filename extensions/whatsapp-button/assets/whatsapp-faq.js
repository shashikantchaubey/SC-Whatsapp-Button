const style = `
  :host { color-scheme: light; }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  .surface { color: #18342c; font: 14px/1.45 system-ui,sans-serif; position: fixed; z-index: var(--layer,1001); }
  .local { position: absolute; inset: auto 8px 56px 8px; z-index: 1; }
  button, a { font: inherit; }
  button { cursor: pointer; }
  button:focus-visible, a:focus-visible { outline: 2px solid #127b5e; outline-offset: 3px; }
  .menu { display: grid; gap: 10px; }
  .menu button { display: flex; align-items: center; justify-content: flex-end; gap: 0; border: 0; background: transparent; padding: 0; }
  .shortcut-label { background: #fff; color: #18342c; padding: 9px 14px; border: 1px solid #dce9e1; border-radius: 12px; box-shadow: 0 3px 8px #062c2516; }
  .shortcut-icon { position: relative; display: grid; place-items: center; width: var(--shortcut-size,44px); height: var(--shortcut-size,44px); background: var(--shortcut,#087b58); color: var(--shortcut-ink,#fff); border-radius: var(--shortcut-radius,50%); font-weight: 700; font-size: 19px; }
  .shortcut-icon svg, .shortcut-icon img { width: 55%; height: 55%; }
  .menu button + button .shortcut-icon { background: #25d366; color: #18342c; border-radius: 50%; }
  .choices button { text-align: start; border: 1px solid #cfe2da; border-radius: 8px; background: #fff; color: #174c3e; padding: 8px 12px; }
  .chat { width: var(--width,360px); max-width: calc(100vw - 24px); border-radius: var(--radius,16px); overflow: hidden; background: var(--chat,#f3f7f5); box-shadow: 0 10px 34px #062c2538; }
  .local .chat { width: 100%; max-width: none; }
  header { background: var(--header,#075e54); color: var(--header-ink,#fff); padding: 10px; display: flex; align-items: center; gap: 8px; }
  header div { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  header small { display: block; }
  header button { border: 0; background: transparent; color: inherit; font-size: 19px; min-width: 34px; min-height: 34px; }
  .avatar { border-radius: 50%; width: 34px; height: 34px; object-fit: cover; display: grid; place-items: center; background: #ffffff33; }
  .transcript { height: min(320px, 49dvh, var(--room, 320px)); min-height: 72px; overflow: auto; padding: var(--gap,12px); display: flex; flex-direction: column; gap: 8px; overscroll-behavior: contain; }
  .local .transcript { height: 220px; }
  .bubble { white-space: pre-wrap; overflow-wrap: anywhere; border-radius: 10px; padding: 8px 10px; max-width: 90%; margin: 0; align-self: start; background: var(--answer,#fff); color: var(--answer-ink,#18342c); }
  .question { align-self: end; background: var(--question,#dcf8c6); color: var(--question-ink,#18342c); }
  .choices { display: grid; gap: 6px; }
  .actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding-top: 4px; }
  .continue { text-decoration: none; border-radius: 8px; padding: 8px 10px; background: var(--primary,#087b58); color: var(--primary-ink,#fff); }
  .again { border: 0; background: transparent; color: #174c3e; text-decoration: underline; min-height: 36px; }
  .footer-actions { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px; padding: 8px var(--gap,12px); background: #fff; }
  .shortcut-bubbles::after { content: ""; position: absolute; width: 7px; height: 7px; bottom: 85%; right: 18%; border-radius: 50%; background: var(--shortcut,#087b58); opacity: 0; pointer-events: none; }
  .branding { padding: 5px 10px; text-align: center; font-size: 11px; background: #fff; color: #34544a; }
  .dots span { display: inline-block; opacity: .6; padding: 0 2px; }
  @media(prefers-reduced-motion:no-preference) {
    .menu,.chat { animation: wa-show .18s ease-out; }
    .dots span { animation: wa-dot .65s alternate infinite; }
    .dots span:nth-child(2) { animation-delay: .15s; }
    .dots span:nth-child(3) { animation-delay: .3s; }
    .shortcut-bubbles::after { animation: wa-shortcut-bubble 1.6s ease-out 2; }
  }
  @keyframes wa-dot { to { opacity: 1; transform: translateY(-3px); } }
  @keyframes wa-show { from { opacity: 0; transform: translateY(5px); } }
  @keyframes wa-shortcut-bubble { 30% { opacity: .8; } 100% { opacity: 0; transform: translate(5px,-14px) scale(.5); } }
`;

function node(doc, tag, text, className) {
  const element = doc.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  if (tag === "button") element.type = "button";
  return element;
}

function ink(hex) {
  const values = hex.slice(1).match(/../g).map((value) => {
    const channel = parseInt(value, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return (values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722) > 0.179 ? "#000" : "#fff";
}

export function faqWhatsAppUrl(number, template, context, faq) {
  const digits = String(number).replace(/\D/g, "");
  if (!/^\d{7,15}$/.test(digits)) return "";
  const replacements = { ...context, faq_question: faq?.question ?? "", faq_answer: faq?.answer ?? "" };
  const text = String(template ?? "").replace(/\{\{\s*(shop_name|product_title|product_url|page_url|faq_question|faq_answer)\s*\}\}/g,
    (_, key) => replacements[key] ?? "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function mountFaqWidget(host, { trigger, getConfig, mode, number, defaultMessage, context, onDirect, onEvent = () => {}, preview = false }) {
  const doc = host.ownerDocument;
  const view = doc.defaultView;
  const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  const css = node(doc, "style", style);
  const surface = node(doc, "div", "", preview ? "surface local" : "surface");
  shadow.replaceChildren(css, surface);
  const controller = new AbortController();
  const { signal } = controller;
  let config;
  let pending;
  let menu;
  let panel;
  let transcript;
  let choices;
  let footer;
  let selectedFaq;
  let busy = false;
  let current = "closed";
  let request = 0;
  let closeTimer;
  let timer;
  let canceled = false;
  const historyKey = "sc-wa-faq-history";
  let history = [];
  if (!preview) {
    try {
      const previous = JSON.parse(view.sessionStorage.getItem(historyKey));
      if (Array.isArray(previous)) history = previous.filter((id) => typeof id === "string").slice(-20);
    } catch {
      // The current page still keeps its conversation if storage is blocked.
    }
  }
  const listen = (el, type, handler, options) => el.addEventListener(type, handler, { ...options, signal });
  const reduced = view.matchMedia("(prefers-reduced-motion: reduce)");
  const button = (text, handler, className) => {
    const el = node(doc, "button", text, className);
    listen(el, "click", handler);
    return el;
  };

  function place() {
    if (preview) return;
    const rect = trigger.getBoundingClientRect();
    if (!rect.width || !rect.height) return close(false);
    const left = rect.left < view.innerWidth / 2;
    surface.style.left = left ? `${Math.max(12, rect.left)}px` : "auto";
    surface.style.right = left ? "auto" : `${Math.max(12, view.innerWidth - rect.right)}px`;
    surface.style.bottom = `${view.innerHeight - rect.top + 8}px`;
    surface.style.setProperty("--room", `${Math.max(72, rect.top - 95)}px`);
    surface.style.setProperty("--layer", String((Number(view.getComputedStyle(trigger).zIndex) || 999) + 1));
  }

  function close(focus = false) {
    request++;
    current = "closed";
    if (menu) menu.hidden = true;
    if (panel) panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (trigger.classList.contains("wa-btn")) trigger.setAttribute("aria-label", trigger.dataset.faqOriginalLabel);
    if (focus) trigger.focus();
  }

  function bubble(text, customer = false) {
    const el = node(doc, "p", text, customer ? "bubble question" : "bubble");
    transcript.append(el);
    return el;
  }

  function scroll() { transcript.scrollTop = transcript.scrollHeight; }

  function refreshFooter() {
    const faq = selectedFaq;
    const link = node(doc, "a", config.whatsappLabel, "continue");
    const url = faqWhatsAppUrl(number, faq?.message || defaultMessage, context, faq);
    if (url) {
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      listen(link, "click", (event) => {
        if (preview) event.preventDefault();
        if (faq) onEvent("faq_whatsapp", faq.id);
        else if (!preview) onDirect(event);
        if (!preview && faq && !faq.message &&
          /(^|[^{])\{(?:product_name|price|product_url|variant|cart_total)\}(?!\})/.test(defaultMessage)) {
          onDirect(event, faq);
        }
      });
      footer.replaceChildren(link, button("Close", () => close(true), "again"));
    } else {
      footer.replaceChildren(button("Close", () => close(true), "again"));
    }
  }

  function offerAnotherQuestion() {
    const group = node(doc, "div", "", "actions");
    group.append(button("Ask another question", () => {
      choices.hidden = false;
      transcript.append(choices);
      choices.querySelector("button")?.focus();
      scroll();
    }, "again"));
    transcript.append(group);
    return group;
  }

  function selectFaq(faq) {
    if (busy) return;
    busy = true;
    choices.hidden = true;
    bubble(faq.question, true);
    onEvent("faq_select", faq.id);
    const dots = bubble("", false);
    dots.classList.add("dots");
    dots.setAttribute("aria-label", "Typing");
    for (let i = 0; i < 3; i++) dots.append(node(doc, "span", "●"));
    scroll();
    function finish(answer) {
      answer.removeAttribute("aria-hidden");
      if (config.followUp) bubble(config.followUp);
      selectedFaq = faq;
      offerAnotherQuestion();
      refreshFooter();
      history = [...history, faq.id].slice(-20);
      if (!preview) {
        try {
          view.sessionStorage.setItem(historyKey, JSON.stringify(history));
        } catch {
          // History remains available until the customer leaves the page.
        }
      }
      busy = false;
      scroll();
    }
    function showAnswer() {
      dots.remove();
      const answer = bubble("");
      const speed = config.advanced.speed;
      if (reduced.matches || speed === 0) { answer.textContent = faq.answer; finish(answer); return; }
      answer.setAttribute("aria-hidden", "true");
      const characters = Array.from(faq.answer);
      const started = view.performance.now();
      const interval = Math.min(speed, 3000 / characters.length);
      timer = view.setInterval(() => {
        const count = Math.floor((view.performance.now() - started) / interval);
        answer.textContent = characters.slice(0, count).join("");
        scroll();
        if (count >= characters.length) { view.clearInterval(timer); finish(answer); }
      }, 32);
    }
    if (reduced.matches) showAnswer();
    else timer = view.setTimeout(showAnswer, 450);
  }

  function build() {
    const { advanced: a } = config;
    for (const [key, value] of Object.entries({ header: a.headerColor, chat: a.background, question: a.customerColor, answer: a.assistantColor, primary: config.color })) {
      surface.style.setProperty(`--${key}`, value);
      surface.style.setProperty(`--${key}-ink`, ink(value));
    }
    surface.style.setProperty("--width", `${a.width}px`);
    surface.style.setProperty("--radius", `${a.radius}px`);
    surface.style.setProperty("--gap", `${a.spacing}px`);
    menu = node(doc, "div", "", "menu");
    menu.setAttribute("aria-label", "Support options");
    const appearance = config.appearance ?? {};
    const shortcutColor = appearance.color || config.color;
    surface.style.setProperty("--shortcut", shortcutColor);
    surface.style.setProperty("--shortcut-ink", ink(shortcutColor));
    surface.style.setProperty("--shortcut-radius", appearance.radius == null ? "50%" : `${appearance.radius}px`);
    surface.style.setProperty("--shortcut-size", `${({ small: 38, medium: 44, large: 52 })[config.size] || 44}px`);
    const shortcut = (label, kind, action) => {
      const item = button("", action);
      const glyph = node(doc, "span", kind === "faq" ? "?" : "↗", "shortcut-icon");
      if (kind === "faq" && appearance.bubbles) glyph.classList.add("shortcut-bubbles");
      glyph.setAttribute("aria-hidden", "true");
      if (kind === "faq" && appearance.svg) {
        const image = node(doc, "img");
        image.alt = "";
        image.src = `data:image/svg+xml,${encodeURIComponent(appearance.svg)}`;
        glyph.replaceChildren(image);
      }
      if (kind === "chat") {
        const icon = trigger.querySelector("svg, img");
        if (icon) glyph.replaceChildren(icon.cloneNode(true));
      }
      item.append(node(doc, "span", label, "shortcut-label"), glyph);
      return item;
    };
    menu.append(shortcut(config.faqLabel, "faq", () => open("faq", true)),
      shortcut(config.whatsappLabel, "chat", onDirect));
    panel = node(doc, "section", "", "chat");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", config.name || context.shop_name || "Store support");
    const header = node(doc, "header");
    let avatar = node(doc, "span", "💬", "avatar");
    avatar.setAttribute("aria-hidden", "true");
    if (a.avatar) {
      const img = node(doc, "img", "", "avatar");
      img.src = a.avatar;
      img.alt = "";
      img.referrerPolicy = "no-referrer";
      listen(img, "error", () => img.replaceWith(avatar), { once: true });
      header.append(img);
    } else header.append(avatar);
    const heading = node(doc, "div");
    heading.append(node(doc, "strong", config.name || context.shop_name || "Store support"), node(doc, "small", "Automated assistant"));
    const minimize = button("−", () => close(true));
    const dismiss = button("×", () => close(true));
    minimize.setAttribute("aria-label", "Minimize chat");
    dismiss.setAttribute("aria-label", "Close chat");
    header.append(heading, minimize, dismiss);
    transcript = node(doc, "div", "", "transcript");
    transcript.setAttribute("role", "log");
    transcript.setAttribute("aria-live", "polite");
    transcript.setAttribute("aria-label", "Conversation");
    footer = node(doc, "div", "", "footer-actions");
    panel.append(header, transcript, footer);
    if (!a.hideBranding) panel.append(node(doc, "footer", "Powered by SC WhatsApp Button", "branding"));
    if (config.welcome) bubble(config.welcome);
    for (const id of history) {
      const faq = config.faqs.find((item) => item.id === id);
      if (!faq) continue;
      bubble(faq.question, true);
      bubble(faq.answer);
      if (config.followUp) bubble(config.followUp);
      selectedFaq = faq;
      offerAnotherQuestion();
    }
    choices = node(doc, "div", "", "choices");
    for (const faq of config.faqs) choices.append(button(faq.question, () => selectFaq(faq)));
    if (config.faqs.length) transcript.append(choices);
    refreshFooter();
    panel.hidden = true;
    menu.hidden = true;
    surface.append(menu, panel);
  }

  async function open(next, focus, fallback = false) {
    const id = ++request;
    try {
      if (!config) {
        pending ??= Promise.resolve().then(getConfig);
        const result = await pending;
        if (id !== request || canceled) return;
        if (!config) { config = result; build(); }
      }
    } catch {
      pending = undefined;
      if (fallback && id === request && !canceled) onDirect();
      return;
    }
    const before = current;
    current = next;
    menu.hidden = next !== "menu";
    panel.hidden = next !== "faq";
    trigger.setAttribute("aria-expanded", String(current !== "closed"));
    if (trigger.classList.contains("wa-btn") && current !== "closed") trigger.setAttribute("aria-label", "Close support");
    place();
    if (next === "faq" && current === "faq" && before !== "faq") {
      onEvent("widget_open");
      scroll();
    }
    if (focus && current !== "closed") (next === "menu" ? menu : panel).querySelector("button")?.focus();
  }
  function delayedClose() {
    view.clearTimeout(closeTimer);
    closeTimer = view.setTimeout(() => {
      if (current === "menu" && !surface.matches(":hover") && !trigger.matches(":hover") &&
        !host.matches(":focus-within") && doc.activeElement !== trigger) close();
    }, 250);
  }

  function activate() {
    view.clearTimeout(closeTimer);
    if (current !== "closed") close();
    else open(mode === "menu" ? "menu" : "faq", true, true);
  }
  if (mode === "menu") {
    listen(trigger, "pointerenter", (event) => {
      if (preview && host.closest('[data-device="mobile"]')) return;
      if (event.pointerType === "mouse" && view.matchMedia("(hover: hover)").matches && current === "closed") open("menu", false);
    });
    listen(trigger, "pointerleave", delayedClose);
    listen(surface, "pointerenter", () => view.clearTimeout(closeTimer));
    listen(surface, "pointerleave", delayedClose);
  }
  listen(doc, "pointerdown", (event) => {
    if (!event.composedPath().includes(host) && !event.composedPath().includes(trigger)) close();
  });
  listen(doc, "keydown", (event) => {
    if (event.key === "Escape" && current !== "closed") { event.preventDefault(); close(true); }
  });
  listen(view, "resize", () => { if (current !== "closed") place(); });
  return { activate, destroy() {
    canceled = true;
    controller.abort();
    view.clearTimeout(closeTimer);
    view.clearTimeout(timer);
    view.clearInterval(timer);
    trigger.removeAttribute("aria-expanded");
    shadow.replaceChildren();
  } };
}

function boot() {
  const trigger = document.querySelector("#wa-chat-button[data-faq-mode]");
  if (!trigger || trigger.dataset.faqMounted) return;
  trigger.dataset.faqMounted = "true";
  const { faqMode, faqShop, faqProduct, faqProductUrl } = trigger.dataset;
  trigger.dataset.faqOriginalLabel = "Open support options";
  trigger.setAttribute("aria-label", trigger.dataset.faqOriginalLabel);
  const closeIcon = node(document, "span", "×", "wa-launch-close");
  closeIcon.setAttribute("aria-hidden", "true");
  trigger.append(closeIcon);
  const host = document.createElement("div");
  document.body.append(host);
  trigger.removeAttribute("data-wa-event");
  trigger.setAttribute("role", "button");
  trigger.setAttribute("aria-expanded", "false");
  let direct = false;
  const fallbackMessage = trigger.dataset.faqDefault ?? "";
  const widget = mountFaqWidget(host, {
    trigger, mode: faqMode, number: trigger.dataset.waNumber, defaultMessage: fallbackMessage,
    context: { shop_name: faqShop, product_title: faqProduct, product_url: faqProductUrl, page_url: location.href },
    async getConfig() {
      const url = `/apps/wa-button-events/faq?page=${encodeURIComponent(location.pathname)}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error("FAQ unavailable");
      return response.json();
    },
    onDirect(event, faq) {
      event?.preventDefault();
      if (!event) { window.location.assign(trigger.href); return; }
      direct = true;
      if (!faq) trigger.dataset.waEvent = "chat";
      try { trigger.click(); }
      finally { delete trigger.dataset.waEvent; direct = false; }
    },
    onEvent(event, faqId) {
      document.dispatchEvent(new CustomEvent("wa:faq-event", { detail: { event, faqId } }));
    },
  });
  trigger.addEventListener("click", (event) => {
    if (direct) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    widget.activate();
  }, true);
  trigger.addEventListener("keydown", (event) => {
    if (event.key === " ") { event.preventDefault(); widget.activate(); }
  });
}

if (typeof document !== "undefined") boot();
