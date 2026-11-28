import { useFetcher, useLoaderData, useRevalidator, useSearchParams } from "react-router";
import { env } from "node:process";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { loadAnalytics } from "../lib/analytics.server";
import { loadSettings, saveSettings } from "../lib/settings.server";
import { EMBED_HANDLE, isEmbedEnabled } from "../lib/theme.server";

export async function loader({ request }) {
  const { admin, session } = await authenticate.admin(request);
  const days = new URL(request.url).searchParams.get("days") === "7" ? 7 : 30;
  const [{ settings }, analytics, embedEnabled] = await Promise.all([
    loadSettings(admin), loadAnalytics(session.shop, days), isEmbedEnabled(admin),
  ]);
  const storefrontUrl = `https://${session.shop}`;
  const embedUrl = `${storefrontUrl}/admin/themes/current/editor?context=apps&activateAppId=${env.SHOPIFY_API_KEY}/${EMBED_HANDLE}`;
  return { analytics, days, enabled: settings.analyticsEnabled, embedEnabled, storefrontUrl, embedUrl, checkedAt: new Date().toISOString() };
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
const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

function ClickTrend({ trend }) {
  const peak = Math.max(...trend.map(({ chat, order }) => chat + order));
  const scale = Math.max(1, peak);
  return (
    <figure className="wa-trend" aria-label="Daily WhatsApp clicks">
      <div className="wa-chart-legend"><span>Chat clicks</span><span>Order clicks</span></div>
      <div className="wa-chart">
        {trend.map(({ day, chat, order }) => {
          const label = `${date.format(new Date(day))} · ${chat} chat, ${order} order`;
          return (
            <div key={day} className="wa-chart-bar" title={label} aria-hidden="true">
              <span style={{ height: `${100 * chat / scale}%` }} />
              <span style={{ height: `${100 * order / scale}%` }} />
            </div>
          );
        })}
      </div>
      <figcaption className="wa-chart-dates">
        <span>{date.format(new Date(trend[0].day))}</span>
        <span>Peak: {number.format(peak)}</span>
        <span>{date.format(new Date(trend.at(-1).day))}</span>
      </figcaption>
      <details>
        <summary>Daily click counts</summary>
        <table className="wa-report-table">
          <thead><tr><th scope="col">Date</th><th scope="col">Chat</th><th scope="col">Order</th></tr></thead>
          <tbody>{trend.map(({ day, chat, order }) => (
            <tr key={day}><td>{date.format(new Date(day))}</td><td>{chat}</td><td>{order}</td></tr>
          ))}</tbody>
        </table>
      </details>
    </figure>
  );
}

export default function Analytics() {
  const { analytics, days, enabled, embedEnabled, storefrontUrl, embedUrl, checkedAt } = useLoaderData();
  const [, setParams] = useSearchParams();
  const activation = useFetcher();
  const revalidator = useRevalidator();
  const refreshing = revalidator.state !== "idle";
  const { totals, trend, mobile, desktop, campaigns } = analytics;
  const clicks = totals.chat + totals.order;
  const receivedClick = clicks + totals.review > 0;
  const mobilePercent = clicks ? Math.round(100 * mobile / clicks) : 0;
  const rate = totals.visitors ? `${(100 * totals.clickers / totals.visitors).toFixed(1)}%` : "—";
  const metrics = [
    ["Unique visitors", totals.visitors], ["WhatsApp clicks", clicks],
    ["Unique clickers", totals.clickers], ["Visitor click rate", rate],
    ["Order button clicks", totals.order], ["Review link clicks", totals.review],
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
        <dl className="wa-metric-list">{metrics.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{typeof value === "number" ? number.format(value) : value}</dd></div>
        ))}</dl>
        <s-section heading="WhatsApp clicks over time">
          <ClickTrend trend={trend} />
        </s-section>
        <div className="wa-report-grid">
          <s-section heading="Clicks by device">
            <div className="wa-device-report">
              <div className="wa-device-report-bar" aria-hidden="true"><span style={{ width: `${mobilePercent}%` }} /><span style={{ width: `${clicks ? 100 - mobilePercent : 0}%` }} /></div>
              <dl><div><dt>Mobile</dt><dd>{number.format(mobile)}</dd></div><div><dt>Desktop</dt><dd>{number.format(desktop)}</dd></div></dl>
            </div>
          </s-section>
          <s-section heading="Top campaigns by clicks">
            {campaigns.length ? <table className="wa-report-table">
              <thead><tr><th scope="col">Source</th><th scope="col">Medium</th><th scope="col">Campaign</th><th scope="col">Clicks</th></tr></thead>
              <tbody>{campaigns.map(({ source, medium, campaign, clicks: count }) => (
                <tr key={JSON.stringify([source, medium, campaign])}><td>{source || "—"}</td><td>{medium || "—"}</td><td>{campaign || "Untagged"}</td><td>{number.format(count)}</td></tr>
              ))}</tbody>
            </table> : <s-paragraph>Campaigns will appear here as shoppers click your buttons.</s-paragraph>}
          </s-section>
        </div>
        <s-paragraph>Unique visitors are estimated per browser. Visitor click rate is the share who clicked a WhatsApp button. Order and review counts measure button clicks. Dates are in UTC.</s-paragraph>
      </div>
    </s-page>
  );
}

export const headers = (args) => boundary.headers(args);
