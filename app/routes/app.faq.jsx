import { useLoaderData, useSearchParams } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { getPlan, pricingUrl } from "../lib/billing.server";
import { loadSettings, saveFaqLaunch, setPlan } from "../lib/settings.server";
import { loadFaq, loadFaqAnalytics, storeFaq } from "../lib/faq.server";
import { sanitizeFaqConfig } from "../lib/faq";
import { FaqSettingsPanel } from "../components/FaqSettingsPanel";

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
    launcher: { icon: settings.icon, size: settings.size, label: settings.label, appearance: settings.appearance },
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
  if (config.enabled && !/^\d{7,15}$/.test(settings.waNumber)) {
    return { error: "Save your WhatsApp number in Settings first." };
  }
  const unchanged = JSON.stringify(config) === JSON.stringify(saved.config);
  if (!unchanged && !await storeFaq(session.shop, config, saved.revision)) {
    return { error: "Settings changed in another tab. Reload before saving again." };
  }
  const revision = unchanged ? saved.revision : saved.revision + 1;
  const error = await saveFaqLaunch(admin, installationId, { enabled: config.enabled })
    .catch(() => "Shopify could not save the launcher.");
  return {
    config, revision,
    error: error ? "FAQ settings were saved. Shopify couldn’t publish the launcher. Select Save FAQ settings to retry." : null,
  };
}

export default function SmartFaq() {
  const data = useLoaderData();
  const [params] = useSearchParams();
  return <s-page heading="Smart FAQ Chatbot">
    <FaqSettingsPanel data={data} initialPage={params.get("section") === "questions" ? "questions" : "settings"} />
  </s-page>;
}

export const headers = (args) => boundary.headers(args);
