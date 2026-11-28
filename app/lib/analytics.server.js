import db from "../db.server";

export async function loadAnalytics(shop, days, button, now = new Date()) {
  const lastDay = new Date(now.toISOString().slice(0, 10));
  const dates = Array.from({ length: days }, (_, index) => {
    const date = new Date(lastDay);
    date.setUTCDate(date.getUTCDate() - days + 1 + index);
    return date.toISOString().slice(0, 10);
  });
  const first = new Date(dates[0]);

  const [[totals], trend, devices, campaigns, attribution] = await db.$transaction([
    db.$queryRaw`
      SELECT COUNT(DISTINCT "visitor")::int AS "visitors",
        COUNT(*) FILTER (WHERE "event" = 'visit')::int AS "visits",
        COUNT(DISTINCT "visitor") FILTER (WHERE "event" = ${button})::int AS "clickers",
        COUNT(*) FILTER (WHERE "event" = ${button})::int AS "clicks",
        COUNT(*) FILTER (WHERE "event" IN ('chat', 'order', 'review'))::int AS "allClicks",
        COUNT(*) FILTER (WHERE "event" = 'review')::int AS "review"
      FROM "StorefrontEvent"
      WHERE "shop" = ${shop} AND "day" BETWEEN ${first}::date AND ${lastDay}::date
    `,
    db.$queryRaw`
      SELECT to_char("day", 'YYYY-MM-DD') AS "day",
        COUNT(*) FILTER (WHERE "event" = ${button})::int AS "clicks",
        COUNT(*) FILTER (WHERE "event" = 'visit')::int AS "visits",
        COUNT(DISTINCT "visitor")::int AS "visitors",
        COUNT(DISTINCT "visitor") FILTER (WHERE "event" = ${button})::int AS "clickers"
      FROM "StorefrontEvent"
      WHERE "shop" = ${shop} AND "day" BETWEEN ${first}::date AND ${lastDay}::date
      GROUP BY "day"
    `,
    db.$queryRaw`
      SELECT "device", COUNT(*)::int AS "clicks"
      FROM "StorefrontEvent"
      WHERE "shop" = ${shop} AND "day" BETWEEN ${first}::date AND ${lastDay}::date
        AND "event" = ${button}
      GROUP BY "device"
    `,
    db.$queryRaw`
      SELECT "source", "medium", "campaign", COUNT(*)::int AS "clicks"
      FROM "StorefrontEvent"
      WHERE "shop" = ${shop} AND "day" BETWEEN ${first}::date AND ${lastDay}::date
        AND "event" = ${button}
      GROUP BY "source", "medium", "campaign"
      ORDER BY "clicks" DESC, "source", "medium", "campaign"
      LIMIT 10
    `,
    db.$queryRaw`
      WITH breakdown AS (
        SELECT kind, tag, COUNT(*)::int AS clicks
        FROM "StorefrontEvent"
        CROSS JOIN LATERAL (VALUES ('source', "source"), ('medium', "medium"), ('campaign', "campaign")) AS tags(kind, tag)
        WHERE "shop" = ${shop} AND "day" BETWEEN ${first}::date AND ${lastDay}::date AND "event" = ${button}
        GROUP BY kind, tag
      ), ranked AS (
        SELECT *, ROW_NUMBER() OVER (PARTITION BY kind ORDER BY clicks DESC, tag) AS rank
        FROM breakdown
      )
      SELECT kind, tag, clicks FROM ranked WHERE rank <= 5 ORDER BY kind, rank
    `,
  ]);
  const trendByDay = new Map(trend.map((row) => [row.day, row]));
  const deviceCounts = Object.fromEntries(devices.map(({ device, clicks }) => [device, clicks]));
  return {
    totals,
    trend: dates.map((day) => trendByDay.get(day) ?? { day, clicks: 0, visitors: 0, visits: 0, clickers: 0 }),
    mobile: deviceCounts.mobile ?? 0,
    desktop: deviceCounts.desktop ?? 0,
    campaigns,
    attribution,
  };
}
