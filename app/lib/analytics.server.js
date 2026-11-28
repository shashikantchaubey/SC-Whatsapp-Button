import db from "../db.server";

export async function loadAnalytics(shop, days, now = new Date()) {
  const lastDay = new Date(now.toISOString().slice(0, 10));
  const dates = Array.from({ length: days }, (_, index) => {
    const date = new Date(lastDay);
    date.setUTCDate(date.getUTCDate() - days + 1 + index);
    return date.toISOString().slice(0, 10);
  });
  const first = new Date(dates[0]);

  const [[totals], trend, devices, campaigns] = await db.$transaction([
    db.$queryRaw`
      SELECT COUNT(DISTINCT "visitor")::int AS "visitors",
        COUNT(DISTINCT "visitor") FILTER (WHERE "event" IN ('chat', 'order'))::int AS "clickers",
        COUNT(*) FILTER (WHERE "event" = 'chat')::int AS "chat",
        COUNT(*) FILTER (WHERE "event" = 'order')::int AS "order",
        COUNT(*) FILTER (WHERE "event" = 'review')::int AS "review"
      FROM "StorefrontEvent"
      WHERE "shop" = ${shop} AND "day" BETWEEN ${first}::date AND ${lastDay}::date
    `,
    db.$queryRaw`
      SELECT to_char("day", 'YYYY-MM-DD') AS "day",
        COUNT(*) FILTER (WHERE "event" = 'chat')::int AS "chat",
        COUNT(*) FILTER (WHERE "event" = 'order')::int AS "order"
      FROM "StorefrontEvent"
      WHERE "shop" = ${shop} AND "day" BETWEEN ${first}::date AND ${lastDay}::date
        AND "event" IN ('chat', 'order')
      GROUP BY "day"
    `,
    db.$queryRaw`
      SELECT "device", COUNT(*)::int AS "clicks"
      FROM "StorefrontEvent"
      WHERE "shop" = ${shop} AND "day" BETWEEN ${first}::date AND ${lastDay}::date
        AND "event" IN ('chat', 'order')
      GROUP BY "device"
    `,
    db.$queryRaw`
      SELECT "source", "medium", "campaign", COUNT(*)::int AS "clicks"
      FROM "StorefrontEvent"
      WHERE "shop" = ${shop} AND "day" BETWEEN ${first}::date AND ${lastDay}::date
        AND "event" IN ('chat', 'order')
      GROUP BY "source", "medium", "campaign"
      ORDER BY "clicks" DESC, "source", "medium", "campaign"
      LIMIT 10
    `,
  ]);
  const trendByDay = new Map(trend.map((row) => [row.day, row]));
  const deviceCounts = Object.fromEntries(devices.map(({ device, clicks }) => [device, clicks]));
  return {
    totals,
    trend: dates.map((day) => trendByDay.get(day) ?? { day, chat: 0, order: 0 }),
    mobile: deviceCounts.mobile ?? 0,
    desktop: deviceCounts.desktop ?? 0,
    campaigns,
  };
}
