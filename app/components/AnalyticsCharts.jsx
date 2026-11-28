const number = new Intl.NumberFormat();
const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

function Area({ values, compact = false }) {
  const width = 360;
  const height = compact ? 55 : 150;
  const max = Math.max(1, ...values);
  const points = values.map((value, index) => [
    index * width / Math.max(1, values.length - 1),
    height - 2 - value * (height - 6) / max,
  ]);
  const line = points.map((point, index) => `${index ? "L" : "M"}${point.join(" ")}`).join(" ");
  return (
    <svg className="wa-area" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <path className="wa-area-fill" d={`${line} L${width} ${height} H0 Z`} />
      <path className="wa-area-line" d={line} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function AnalyticsMetric({ label, value, values, children }) {
  return (
    <div className="wa-analytics-card wa-metric-card">
      <dt>{label}</dt>
      <dd>{number.format(value)}</dd>
      {children && <small>{children}</small>}
      <div className="wa-spark"><Area values={values} compact /></div>
    </div>
  );
}

export function AnalyticsTrend({ trend, metric, heading, bars = false }) {
  const values = trend.map((row) => row[metric]);
  const peak = Math.max(...values);
  const scale = Math.max(1, peak);
  const ticks = trend.length <= 7 ? trend : trend.filter((_, index) => index % 7 === 0 || index === trend.length - 1);
  return (
    <section className="wa-analytics-card" aria-label={heading}>
      <h2>{heading}</h2>
      <figure className="wa-report-figure">
        <div className="wa-report-plot" aria-hidden="true">
          <div className="wa-report-scale"><span>{number.format(peak)}</span><span>0</span></div>
          {bars ? <div className="wa-report-columns">
            {trend.map(({ day }, index) => (
              <span key={day} title={`${date.format(new Date(day))}: ${number.format(values[index])}`}
                style={{ height: `${100 * values[index] / scale}%` }} />
            ))}
          </div> : <Area values={values} />}
        </div>
        <figcaption className="wa-report-plot-dates">
          {ticks.map(({ day }) => <span key={day}>{date.format(new Date(day))}</span>)}
        </figcaption>
      </figure>
      <details className="wa-analytics-details">
        <summary>Daily counts</summary>
        <table className="wa-report-table">
          <thead><tr><th scope="col">Date</th><th scope="col">Count</th></tr></thead>
          <tbody>{trend.map(({ day }, index) => (
            <tr key={day}><td>{date.format(new Date(day))}</td><td>{number.format(values[index])}</td></tr>
          ))}</tbody>
        </table>
      </details>
    </section>
  );
}

export function AnalyticsDevices({ mobile, desktop }) {
  const total = mobile + desktop;
  const share = total ? mobile / total * 100 : 0;
  return (
    <section className="wa-analytics-card wa-report-devices" aria-label="Clicks by device">
      <h2>Clicks by device</h2>
      <div className="wa-report-donut" data-empty={total === 0} style={{ "--wa-mobile-share": `${share}%` }}>
        <strong>{number.format(total)}</strong>
      </div>
      <dl className="wa-report-device-key">
        <div><dt>Mobile</dt><dd>{number.format(mobile)}</dd></div>
        <div><dt>Desktop</dt><dd>{number.format(desktop)}</dd></div>
      </dl>
    </section>
  );
}

export function AnalyticsRanking({ heading, rows }) {
  const max = Math.max(1, ...rows.map(({ clicks }) => clicks));
  return (
    <section className="wa-analytics-card wa-report-ranking">
      <h2>{heading}</h2>
      {rows.length ? <dl>{rows.map(({ tag, clicks }) => (
        <div key={tag} style={{ "--wa-rank-share": `${100 * clicks / max}%` }}>
          <dt>{tag || "Untagged"}</dt><dd>{number.format(clicks)}</dd>
        </div>
      ))}</dl> : <p>No clicks in this date range.</p>}
    </section>
  );
}
