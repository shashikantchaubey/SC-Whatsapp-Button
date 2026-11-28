import { useEffect, useMemo, useRef, useState } from "react";
import { useFetcher, useLoaderData, useRevalidator, useSearchParams } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { getPlan, pricingUrl } from "../lib/billing.server";
import { loadSettings, saveFaqLaunch, setPlan } from "../lib/settings.server";
import { loadFaq, loadFaqAnalytics, storeFaq } from "../lib/faq.server";
import { availableFaqs, FAQ_LIMIT, FAQ_MODES, publicFaqConfig, sanitizeFaqConfig } from "../lib/faq";
import { faqWhatsAppUrl, mountFaqWidget } from "../../extensions/whatsapp-button/assets/whatsapp-faq";
import "../styles/faq.css";

export async function loader({ request }) {
  const { admin, session } = await authenticate.admin(request);
  const [plan, { config, revision }, { settings }] = await Promise.all([
    getPlan(admin), loadFaq(session.shop), loadSettings(admin),
  ]);
  if (settings.plan !== plan) await setPlan(admin, plan);
  const premium = plan === "premium";
  return {
    config, revision, premium, upgrade: pricingUrl(session.shop),
    number: settings.waNumber, message: settings.message, analyticsEnabled: settings.analyticsEnabled,
    analytics: await loadFaqAnalytics(session.shop, premium),
  };
}

export async function action({ request }) {
  const { admin, session } = await authenticate.admin(request);
  const input = await request.json().catch(() => null);
  if (!input || !Number.isInteger(input.revision)) return { error: "Invalid FAQ settings." };
  const [plan, saved, { installationId, settings }] = await Promise.all([
    getPlan(admin), loadFaq(session.shop), loadSettings(admin),
  ]);
  if (input.revision !== saved.revision) return { error: "Settings changed in another tab. Reload before saving again." };
  let config;
  try {
    config = sanitizeFaqConfig(input.config, saved.config, plan === "premium");
  } catch (error) {
    return { error: error.message };
  }
  if (config.enabled && config.mode !== "direct" && !/^\d{7,15}$/.test(settings.waNumber)) {
    return { error: "Save your WhatsApp number in Settings first." };
  }
  const unchanged = JSON.stringify(config) === JSON.stringify(saved.config);
  if (!unchanged && !await storeFaq(session.shop, config, saved.revision)) {
    return { error: "Settings changed in another tab. Reload before saving again." };
  }
  const revision = unchanged ? saved.revision : saved.revision + 1;
  const error = await saveFaqLaunch(admin, installationId, {
    enabled: config.enabled, mode: config.mode, size: config.size, position: config.position, color: config.color,
  }).catch(() => "Shopify could not save the launcher.");
  return {
    config, revision,
    error: error ? "FAQ settings were saved. Shopify couldn’t publish the launcher. Select Save FAQ settings to retry." : null,
  };
}

const generalFields = [
  ["name", "Chatbot name", 60], ["welcome", "Welcome message", 500],
  ["followUp", "Follow-up message", 240], ["faqLabel", "Quick Answers button label", 40],
  ["whatsappLabel", "WhatsApp button label", 40],
];
const advancedColors = [
  ["headerColor", "Header"], ["background", "Chat background"],
  ["customerColor", "Customer bubble"], ["assistantColor", "Assistant bubble"],
];
const advancedNumbers = [
  ["width", "Widget width (px)", 280, 520], ["radius", "Corner radius (px)", 0, 32],
  ["spacing", "Conversation spacing (px)", 6, 24], ["speed", "Typing delay (ms per character)", 0, 75],
];
const templates = [
  { question: "How can I track my order?", answer: "", message: "Hi! Can you help me track my order?" },
  { question: "What is your return policy?", answer: "", message: "Hi! Can you help me with a return?" },
];
const previewContext = {
  shop_name: "Sample store", product_title: "Everyday Tote",
  product_url: "https://example.com/products/everyday-tote", page_url: "https://example.com/products/everyday-tote",
};

function FaqPreview({ config, premium, number, message }) {
  const host = useRef(null);
  const trigger = useRef(null);
  const mounted = useRef(null);
  const [device, setDevice] = useState("desktop");
  const [previewMessage, setPreviewMessage] = useState("");
  const model = useMemo(() => publicFaqConfig(sanitizeFaqConfig({
    ...config, faqs: config.faqs.filter((faq) => faq.question.trim() && faq.answer.trim())
      .map((faq) => ({ ...faq, page: "" })),
  }, config, premium), premium, "/products/everyday-tote"), [config, premium]);
  useEffect(() => {
    setPreviewMessage("");
    if (!model.enabled || model.mode === "direct") return;
    const widget = mountFaqWidget(host.current, {
      trigger: trigger.current, getConfig: () => model, mode: model.mode,
      number: number || "15555550100", defaultMessage: message, context: previewContext, preview: true,
      onDirect: () => setPreviewMessage(message),
      onEvent: (name, id) => {
        if (name !== "faq_whatsapp") return;
        const faq = model.faqs.find((item) => item.id === id);
        const url = faqWhatsAppUrl(number || "15555550100", faq?.message || message, previewContext, faq);
        setPreviewMessage(url ? new URL(url).searchParams.get("text") ?? "" : "");
      },
    });
    mounted.current = widget;
    return () => { widget.destroy(); mounted.current = null; };
  }, [model, number, message]);
  return (
    <s-section heading="Interactive preview">
      <s-stack direction="inline" gap="small">
        <s-button variant={device === "desktop" ? "primary" : "secondary"} onClick={() => setDevice("desktop")}>Desktop</s-button>
        <s-button variant={device === "mobile" ? "primary" : "secondary"} onClick={() => setDevice("mobile")}>Mobile</s-button>
      </s-stack>
      <div className="wa-faq-preview" data-device={device} data-position={model.position} data-size={model.size}>
        <div ref={host} />
        <button className="wa-faq-preview-trigger" type="button" ref={trigger}
          style={{ borderColor: model.color }} onClick={() => mounted.current ? mounted.current.activate() : setPreviewMessage(message)}>
          {model.enabled && model.mode !== "direct" ? "Open support" : "Chat on WhatsApp"}
        </button>
      </div>
      {previewMessage && <p className="wa-faq-preview-message" role="status">WhatsApp preview: {previewMessage}</p>}
    </s-section>
  );
}

function FaqAnalytics({ analytics, config, premium, enabled }) {
  const refresh = useRevalidator();
  const { counts, questions, conversion } = analytics;
  const selects = counts.faq_select ?? 0;
  const exits = counts.faq_whatsapp ?? 0;
  const byQuestion = new Map();
  for (const row of questions) {
    const entry = byQuestion.get(row.faqId) ?? { selects: 0, exits: 0 };
    entry[row.event === "faq_select" ? "selects" : "exits"] = row._count._all;
    byQuestion.set(row.faqId, entry);
  }
  const ranking = [...byQuestion].sort((a, b) => b[1].selects - a[1].selects).slice(0, 10);
  const names = new Map(config.faqs.map(({ id, question }) => [id, question]));
  return (
    <s-section heading="FAQ analytics">
      <s-stack direction="block" gap="small">
        <s-paragraph>Last 30 days</s-paragraph>
        {!enabled && <s-link href="/app/analytics">Enable storefront analytics to start collecting events</s-link>}
        <s-button loading={refresh.state !== "idle"} onClick={() => refresh.revalidate()}>Refresh</s-button>
        <dl className="wa-faq-counts">
          {[
            ["Widget opens", counts.widget_open], ["FAQ selections", selects],
            ["Direct WhatsApp clicks", counts.chat], ["FAQ-to-WhatsApp clicks", exits],
          ].map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{count ?? 0}</dd></div>)}
        </dl>
        {premium ? <>
          <s-text>FAQ-to-WhatsApp click rate: {conversion?.interactions
            ? `${(100 * conversion.continued / conversion.interactions).toFixed(1)}%` : "—"}</s-text>
          <s-paragraph>Counts each browser once per FAQ. A WhatsApp click opens the message draft.</s-paragraph>
          {ranking.length > 0 && <table className="wa-report-table">
            <thead><tr><th scope="col">Top questions</th><th scope="col">Selections</th><th scope="col">WhatsApp clicks</th></tr></thead>
            <tbody>{ranking.map(([id, entry]) => <tr key={id}><td>{names.get(id) ?? "Deleted FAQ"}</td><td>{entry.selects}</td><td>{entry.exits}</td></tr>)}</tbody>
          </table>}
        </> : <s-text>Question rankings and click-through rates are available on Premium.</s-text>}
      </s-stack>
    </s-section>
  );
}

export default function SmartFaq() {
  const data = useLoaderData();
  const [params] = useSearchParams();
  const fetcher = useFetcher();
  const [config, setConfig] = useState(data.config);
  const [revision, setRevision] = useState(data.revision);
  const [page, setPage] = useState(() => params.get("section") === "questions" ? "questions" : "settings");
  const [dragging, setDragging] = useState(null);
  const modal = useRef(null);
  useEffect(() => {
    if (!fetcher.data?.config) return;
    setConfig(fetcher.data.config);
    setRevision(fetcher.data.revision);
  }, [fetcher.data]);
  const patch = (value) => setConfig((previous) => ({ ...previous, ...value }));
  const toggleChatbot = (enabled) => patch({ enabled, mode: enabled && config.mode === "direct" ? "menu" : config.mode });
  const advanced = (value) => setConfig((previous) => ({ ...previous, advanced: { ...previous.advanced, ...value } }));
  const changeFaq = (id, value) => setConfig((previous) => ({
    ...previous, faqs: previous.faqs.map((faq) => faq.id === id ? { ...faq, ...value } : faq),
  }));
  function addFaq(template = {}) {
    if (!data.premium && config.faqs.length >= FAQ_LIMIT) { modal.current.showModal(); return; }
    patch({ faqs: [...config.faqs, {
      question: "", answer: "", message: "", page: "", active: true, ...template, id: crypto.randomUUID(),
      ...(template.answer ? {} : { active: false }),
    }] });
  }
  function move(from, to) {
    if (from === null || from === to || to < 0 || to >= config.faqs.length) return;
    const faqs = [...config.faqs];
    faqs.splice(to, 0, faqs.splice(from, 1)[0]);
    patch({ faqs });
    setDragging(null);
  }
  const visibleIds = new Set(availableFaqs(config.faqs, data.premium).map(({ id }) => id));
  const input = (field, label, max) => <s-text-field key={field} label={label} value={config[field]} maxLength={max}
    onInput={(event) => patch({ [field]: event.currentTarget.value })} />;
  const select = (key, label, options) => <s-select label={label} value={config[key]}
    onChange={(event) => patch({ [key]: event.currentTarget.value })}>
    {options.map(([value, name]) => <s-option key={value} value={value}>{name}</s-option>)}
  </s-select>;
  return (
    <s-page heading="Smart FAQ Chatbot">
      <nav className="wa-step-nav" aria-label="Smart FAQ sections">
        {[["settings", "Setup"], ["questions", "Questions"], ["appearance", "Appearance"], ["analytics", "Analytics"]].map(([key, label]) =>
          <button key={key} type="button" aria-current={page === key ? "page" : undefined} onClick={() => setPage(key)}>{label}</button>)}
      </nav>
      {fetcher.data?.error && <s-banner tone="critical">{fetcher.data.error}</s-banner>}
      {fetcher.data?.config && !fetcher.data.error && <s-banner tone="success">FAQ settings saved.</s-banner>}
      {page === "settings" && <s-section heading="Widget setup">
        <s-stack direction="block" gap="base">
          <s-switch label="Enable Smart FAQ Chatbot" checked={config.enabled} onChange={(event) => {
            toggleChatbot(event.currentTarget.checked);
          }} />
          {select("mode", "Button Interaction Mode", FAQ_MODES)}
          <s-paragraph>Keep the WhatsApp chat button and app embed enabled on your live theme. Choose a support mode to show the widget.</s-paragraph>
          {generalFields.map(([field, label, max]) => input(field, label, max))}
        </s-stack>
      </s-section>}
      {page === "questions" && <s-section heading="Frequently asked questions">
        <div className="wa-faq-list">
          <s-switch label="Enable Smart FAQ Chatbot" checked={config.enabled}
            details="Turn this off to keep your saved questions hidden on the storefront."
            onChange={(event) => toggleChatbot(event.currentTarget.checked)} />
          <div className="wa-faq-row">
            <s-text>{data.premium ? "Unlimited FAQs" : `${config.faqs.length} of 2 FAQs used`}</s-text>
            <s-button variant="primary" onClick={() => addFaq()}>Add FAQ</s-button>
          </div>
          {!data.premium && config.faqs.length > FAQ_LIMIT && <s-banner tone="info">
            Use the Enabled toggles or reorder FAQs to choose which two appear. Additional FAQs stay saved for Premium.
          </s-banner>}
          <details>
            <summary>FAQ templates</summary>
            <p>Templates start disabled. Add your store’s answer before enabling one.</p>
            <div className="wa-faq-row">{templates.map((item) =>
              <s-button key={item.question} onClick={() => addFaq(item)}>{item.question}</s-button>)}</div>
          </details>
          {config.faqs.map((faq, index) => {
            const locked = !data.premium && config.faqs.length > FAQ_LIMIT && !visibleIds.has(faq.id);
            return <section key={faq.id} className="wa-faq-card" onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => { event.preventDefault(); move(dragging, index); }}>
              <div className="wa-faq-row">
                <button type="button" draggable onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", faq.id);
                  setDragging(index);
                }} onDragEnd={() => setDragging(null)}>Drag FAQ {index + 1}</button>
                <s-button disabled={index === 0} onClick={() => move(index, index - 1)}>Move up</s-button>
                <s-button disabled={index === config.faqs.length - 1} onClick={() => move(index, index + 1)}>Move down</s-button>
                <s-button onClick={() => addFaq(faq)}>Duplicate</s-button>
                <s-button tone="critical" onClick={() => patch({ faqs: config.faqs.filter(({ id }) => id !== faq.id) })}>Delete</s-button>
              </div>
              <s-switch label="Enabled" checked={faq.active} onChange={(event) => changeFaq(faq.id, { active: event.currentTarget.checked })} />
              {locked && <s-text>Locked by Free plan. Enable and move this FAQ into the first two enabled entries to edit it.</s-text>}
              <s-text-field label="Question" value={faq.question} maxLength={160} disabled={locked}
                onInput={(event) => changeFaq(faq.id, { question: event.currentTarget.value })} />
              <s-text-area label="Predefined answer" value={faq.answer} maxLength={3000} disabled={locked}
                onInput={(event) => changeFaq(faq.id, { answer: event.currentTarget.value })} />
              <s-text-area label="Prefilled WhatsApp message" value={faq.message} maxLength={1000} disabled={locked}
                onInput={(event) => changeFaq(faq.id, { message: event.currentTarget.value })} />
              {data.premium && <s-text-field label="Limit to a page path (optional)" placeholder="/pages/shipping"
                value={faq.page} onInput={(event) => changeFaq(faq.id, { page: event.currentTarget.value })} />}
              {faq.answer && <details><summary>Preview answer</summary><p className="wa-faq-preview-message">{faq.answer}</p></details>}
            </section>;
          })}
          <s-paragraph>WhatsApp placeholders: {"{{shop_name}}, {{product_title}}, {{product_url}}, {{page_url}}, {{faq_question}}, {{faq_answer}}"}</s-paragraph>
        </div>
      </s-section>}
      {page === "appearance" && <s-section heading="Chatbot appearance">
        <s-stack direction="block" gap="base">
          <label className="wa-faq-color">Primary color <input type="color" value={config.color} onChange={(event) => patch({ color: event.target.value })} /></label>
          {select("position", "Button position", [["inherit", "Use chat settings"], ["bottom-left", "Bottom left"], ["bottom-right", "Bottom right"]])}
          {select("size", "Button size", [["inherit", "Use chat settings"], ["small", "Small"], ["medium", "Medium"], ["large", "Large"]])}
          {data.premium ? <>
            <s-url-field label="Custom avatar URL" value={config.advanced.avatar} onInput={(event) => advanced({ avatar: event.currentTarget.value })} />
            {advancedColors.map(([field, label]) => <label key={field} className="wa-faq-color">{label}
              <input type="color" value={config.advanced[field]} onChange={(event) => advanced({ [field]: event.target.value })} /></label>)}
            {advancedNumbers.map(([field, label, min, max]) => <s-number-field key={field} label={label}
              min={min} max={max} value={String(config.advanced[field])} onInput={(event) => advanced({ [field]: event.currentTarget.value })} />)}
            <s-checkbox label="Remove app branding" checked={config.advanced.hideBranding}
              onChange={(event) => advanced({ hideBranding: event.currentTarget.checked })} />
          </> : <s-text>Custom avatars, advanced styling, and branding removal are available on Premium.</s-text>}
        </s-stack>
      </s-section>}
      {page === "analytics" && <FaqAnalytics analytics={data.analytics} config={data.config}
        premium={data.premium} enabled={data.analyticsEnabled} />}
      {page !== "analytics" && <div className="wa-step-controls">
        <s-button variant="primary" loading={fetcher.state !== "idle"}
          onClick={() => fetcher.submit({ revision, config }, { method: "post", encType: "application/json" })}>Save FAQ settings</s-button>
      </div>}
      {page !== "analytics" && <div slot="aside"><FaqPreview config={config} premium={data.premium} number={data.number} message={data.message} /></div>}
      <dialog ref={modal} className="wa-faq-dialog" aria-labelledby="wa-faq-upgrade">
        <h2 id="wa-faq-upgrade">Unlock Unlimited FAQs</h2>
        <p>Your customers have more questions. Give them more answers.</p>
        <p>Upgrade to Premium to create unlimited FAQs, reduce repetitive customer enquiries and provide a better shopping experience.</p>
        <div className="wa-faq-row">
          {data.upgrade && <s-button variant="primary" href={data.upgrade} target="_top">Upgrade to Premium</s-button>}
          <s-button onClick={() => modal.current.close()}>Maybe Later</s-button>
        </div>
      </dialog>
    </s-page>
  );
}

export const headers = (args) => boundary.headers(args);
