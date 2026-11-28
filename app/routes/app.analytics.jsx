import { useFetcher, useLoaderData, useRevalidator, useSearchParams } from "react-router";
import { env } from "node:process";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { loadAnalytics } from "../lib/analytics.server";
import { loadSettings, saveSettings } from "../lib/settings.server";
import { EMBED_HANDLE, isEmbedEnabled } from "../lib/theme.server";
import { AnalyticsDevices, AnalyticsMetric, AnalyticsRanking, AnalyticsTrend } from "../components/AnalyticsCharts";

export async function loader({ request }) {
  const { admin, session } = await authenticate.admin(request);
  const params = new URL(request.url).searchParams;
  const days = params.get("days") === "7" ? 7 : 30;
  const button = params.get("button") === "order" ? "order" : "chat";
  const [{ settings }, analytics, embedEnabled] = await Promise.all([
    loadSettings(admin), loadAnalytics(session.shop, days, button), isEmbedEnabled(admin),
  ]);
  const storefrontUrl = `https://${session.shop}`;
  const embedUrl = `${storefrontUrl}/admin/themes/current/editor?context=apps&activateAppId=${env.SHOPIFY_API_KEY}/${EMBED_HANDLE}`;
  return { analytics, days, button, enabled: settings.analyticsEnabled, embedEnabled, storefrontUrl, embedUrl, checkedAt: new Date().toISOString() };
}

export async function action({ request }) {
  const { admin } = await authenticate.admin(request);
  const form = await request.formData();
  if (form.get("intent") !== "enable") return { error: "Unknown analytics action." };
  const { installationId, settings } = await loadSettings(admin);
  if (settings.analyticsEnabled) return { enabled: true };
  const error = await saveSettings(admin, installationId, { ...settings, analyticsEnabled: true });
  return error ? { error } : { enabled: true };
}

const number = new Intl.NumberFormat();
export default function Analytics() {
  const { analytics, days, button, enabled, embedEnabled, storefrontUrl, embedUrl, checkedAt } = useLoaderData();
  const [, setParams] = useSearchParams();
  const activation = useFetcher();
  const revalidator = useRevalidator();
  const refreshing = revalidator.state !== "idle";
  const { totals, trend, mobile, desktop, campaigns, attribution } = analytics;
  const receivedClick = totals.allClicks > 0;
  const label = button === "order" ? "Order button" : "Chat button";
  const rate = totals.visitors ? (100 * totals.clickers / totals.visitors).toFixed(1) + "%" : null;
  const metrics = [
    [label + " clicks", "clicks"], ["Tracked visits", "visits"],
    ["Unique store visitors", "visitors"], ["Unique clickers", "clickers"],
  ];
  return (
    <s-page heading="WhatsApp analytics">
      <div className="wa-analytics-dashboard">
        <div className="wa-dashboard-intro">
          <div><s-heading>Storefront performance</s-heading><s-paragraph>Last refreshed {checkedAt.slice(11, 16)} UTC</s-paragraph></div>
          <div className="wa-report-actions">
            <s-select label="Date range" value={String(days)} onChange={(event) => {
              const value = event.currentTarget.value;
              setParams((previous) => {
                const next = new URLSearchParams(previous);
                next.set("days", value);
                return next;
              });
            }}>
              <s-option value="7">Last 7 days</s-option>
              <s-option value="30">Last 30 days</s-option>
            </s-select>
            <s-button onClick={() => revalidator.revalidate()} loading={refreshing} disabled={activation.state !== "idle"}>
              Refresh
            </s-button>
          </div>
        </div>
        {activation.data?.error && <s-banner tone="critical">{activation.data.error}</s-banner>}
        {(!enabled || embedEnabled !== true || !receivedClick) && (
          <s-section heading="Set up storefront analytics">
            <ol className="wa-analytics-setup">
              <li>
                <span>{enabled ? "✓ " : ""}Turn on analytics</span>
                {!enabled && <s-button variant="primary" loading={activation.state !== "idle"}
                  onClick={() => activation.submit({ intent: "enable" }, { method: "post" })}>
                  Enable analytics
                </s-button>}
              </li>
              <li>
                <span>{embedEnabled === true ? "✓ App embed enabled on the live theme" : "Enable the app embed and save your live theme"}</span>
                {embedEnabled !== true && <s-button href={embedUrl} target="_blank">Open app embeds</s-button>}
              </li>
              <li>
                <span>{receivedClick ? "✓ Storefront click received" : "Visit your storefront, allow analytics if asked, and click a WhatsApp button. Then select Refresh."}</span>
                {!receivedClick && <s-button href={storefrontUrl} target="_blank">Open storefront</s-button>}
              </li>
            </ol>
            {embedEnabled === null && <s-paragraph>Shopify couldn’t confirm your live theme’s embed status. Check the toggle in the theme editor.</s-paragraph>}
          </s-section>
        )}
        <nav className="wa-step-nav" aria-label="Button reports">
          {[["chat", "Chat button"], ["order", "Order on WhatsApp"]].map(([key, name]) => (
            <button key={key} type="button" aria-current={key === button ? "page" : undefined} onClick={() =>
              setParams((previous) => {
                const next = new URLSearchParams(previous);
                next.set("button", key);
                return next;
              })}>{name}</button>
          ))}
        </nav>
        <dl className="wa-metric-list">
          {metrics.map(([title, key]) => (
            <AnalyticsMetric key={key} label={title} value={totals[key]} values={trend.map((row) => row[key])}>
              {key === "clickers" && rate ? rate + " visitor click rate" : null}
            </AnalyticsMetric>
          ))}
        </dl>
        <div className="wa-report-trends">
          <AnalyticsTrend trend={trend} metric="clicks" heading={label + " clicks"} />
          <AnalyticsTrend trend={trend} metric="visits" heading="Tracked storefront visits" bars />
        </div>
        <div className="wa-report-breakdowns">
          <AnalyticsDevices mobile={mobile} desktop={desktop} />
          {[["source", "UTM sources"], ["medium", "UTM mediums"], ["campaign", "UTM campaigns"]].map(([kind, title]) => (
            <AnalyticsRanking key={kind} heading={title} rows={attribution.filter((row) => row.kind === kind)} />
          ))}
        </div>
        <section className="wa-analytics-card">
          {button === "order" && <p>Review link clicks <strong>{number.format(totals.review)}</strong></p>}
          <details className="wa-analytics-details">
            <summary>Campaign details</summary>
            {campaigns.length ? <table className="wa-report-table">
              <thead><tr><th scope="col">Source</th><th scope="col">Medium</th><th scope="col">Campaign</th><th scope="col">Clicks</th></tr></thead>
              <tbody>{campaigns.map(({ source, medium, campaign, clicks: count }) => (
                <tr key={JSON.stringify([source, medium, campaign])}><td>{source || "—"}</td><td>{medium || "—"}</td><td>{campaign || "Untagged"}</td><td>{number.format(count)}</td></tr>
              ))}</tbody>
            </table> : <p>Campaigns will appear here as shoppers click this button.</p>}
          </details>
        </section>
        <s-paragraph>Tracked visits count each browser once per day. Unique visitors are estimated across the selected date range. Dates are in UTC.</s-paragraph>
      </div>
    </s-page>
  );
}

export const headers = (args) => boundary.headers(args);
