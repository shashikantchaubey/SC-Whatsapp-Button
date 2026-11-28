import { useLoaderData, useSearchParams } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { loadAnalytics } from "../lib/analytics.server";
import { loadSettings } from "../lib/settings.server";

export async function loader({ request }) {
  const { admin, session } = await authenticate.admin(request);
  const days = new URL(request.url).searchParams.get("days") === "7" ? 7 : 30;
  const [{ settings }, analytics] = await Promise.all([
    loadSettings(admin), loadAnalytics(session.shop, days),
  ]);
  return { analytics, days, enabled: settings.analyticsEnabled };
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
  const { analytics, days, enabled } = useLoaderData();
  const [, setParams] = useSearchParams();
  const { totals, trend, mobile, desktop, campaigns } = analytics;
  const clicks = totals.chat + totals.order;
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
          <div><s-heading>Storefront performance</s-heading><s-paragraph>See how shoppers use your WhatsApp buttons.</s-paragraph></div>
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
        </div>
        {!enabled && <s-banner heading="Analytics collection is off" tone="info">
          Turn on storefront analytics in Settings and enable the app embed in your live theme. <s-link href="/app">Open settings</s-link>
        </s-banner>}
        {enabled && !totals.visitors && <s-banner heading="Waiting for storefront activity" tone="info">
          Counts appear after shoppers visit a storefront with the app embed enabled and analytics permitted.
        </s-banner>}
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
