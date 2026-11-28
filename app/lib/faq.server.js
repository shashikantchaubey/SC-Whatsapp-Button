import db from "../db.server";
import { FAQ_DEFAULTS } from "./faq";
import { sanitizeButtonAppearance } from "./button-appearance";

export async function loadFaq(shop) {
  const row = await db.faqConfiguration.findUnique({ where: { shop } });
  const config = row?.config ?? FAQ_DEFAULTS;
  return {
    config: { ...config, mode: "menu",
      appearance: sanitizeButtonAppearance(config.appearance) },
    revision: row?.revision ?? 0,
  };
}

export async function storeFaq(shop, config, revision) {
  if (!revision) {
    const result = await db.faqConfiguration.createMany({ data: [{ shop, config }], skipDuplicates: true });
    return result.count === 1;
  }
  const result = await db.faqConfiguration.updateMany({
    where: { shop, revision }, data: { config, revision: { increment: 1 } },
  });
  return result.count === 1;
}

export async function loadFaqAnalytics(shop, premium) {
  const day = new Date(new Date().toISOString().slice(0, 10));
  day.setUTCDate(day.getUTCDate() - 29);
  const where = { shop, day: { gte: day } };
  const [counts, questions, conversion] = await Promise.all([
    db.storefrontEvent.groupBy({
      by: ["event"], where: { ...where, event: { in: ["widget_open", "faq_select", "chat", "faq_whatsapp"] } },
      _count: { _all: true },
    }),
    premium ? db.storefrontEvent.groupBy({
      by: ["faqId", "event"], where: { ...where, faqId: { not: null }, event: { in: ["faq_select", "faq_whatsapp"] } },
      _count: { _all: true },
    }) : [],
    premium ? db.$queryRaw`
      SELECT COUNT(*) FILTER (WHERE interacted)::int AS "interactions",
        COUNT(*) FILTER (WHERE interacted AND continued)::int AS "continued"
      FROM (
        SELECT BOOL_OR("event" = 'faq_select') AS interacted,
          BOOL_OR("event" = 'faq_whatsapp') AS continued
        FROM "StorefrontEvent"
        WHERE "shop" = ${shop} AND "day" >= ${day}::date
          AND "faqId" IS NOT NULL AND "event" IN ('faq_select', 'faq_whatsapp')
        GROUP BY "visitor", "faqId"
      ) interactions
    ` : [],
  ]);
  return {
    counts: Object.fromEntries(counts.map(({ event, _count }) => [event, _count._all])),
    questions,
    conversion: conversion[0] ?? null,
  };
}
