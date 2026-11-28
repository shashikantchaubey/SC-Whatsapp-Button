import { createHmac } from "node:crypto";
import { env } from "node:process";
import db from "../db.server";
import { authenticate } from "../shopify.server";
import { FAQ_ID } from "../lib/faq";

const events = ["visit", "chat", "order", "review", "widget_open", "faq_select", "faq_whatsapp"];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function campaignTag(value) {
  return typeof value === "string" && /^[a-z0-9][a-z0-9_.+ -]{0,79}$/i.test(value)
    ? value.trim().toLowerCase()
    : "";
}

export async function action({ request }) {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const { session } = await authenticate.public.appProxy(request);
  if (!session) return new Response(null, { status: 403 });

  let data;
  try {
    const body = await request.text();
    if (body.length > 1024) return new Response(null, { status: 413 });
    data = JSON.parse(body);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!events.includes(data?.event) || !["mobile", "desktop"].includes(data.device) ||
      typeof data.visitor !== "string" || !uuid.test(data.visitor) ||
      typeof data.id !== "string" || !uuid.test(data.id)) {
    return new Response(null, { status: 400 });
  }

  const shop = session.shop;
  const visitor = createHmac("sha256", env.SHOPIFY_API_SECRET)
    .update(`${shop}:${data.visitor.toLowerCase()}`).digest("hex");
  const date = new Date().toISOString().slice(0, 10);
  const key = data.event === "visit" ? `visit:${date}:${visitor}` : data.id.toLowerCase();
  await db.storefrontEvent.createMany({
    skipDuplicates: true,
    data: [{
      shop, key, visitor, day: new Date(date), event: data.event, device: data.device,
      source: campaignTag(data.source), medium: campaignTag(data.medium),
      campaign: campaignTag(data.campaign),
      faqId: ["faq_select", "faq_whatsapp"].includes(data.event) &&
        typeof data.faqId === "string" && FAQ_ID.test(data.faqId) ? data.faqId : null,
    }],
  });
  return new Response(null, { status: 204 });
}
