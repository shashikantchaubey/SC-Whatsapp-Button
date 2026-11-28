import { authenticate } from "../shopify.server";
import { loadSettings } from "../lib/settings.server";
import { loadFaq } from "../lib/faq.server";
import { publicFaqConfig } from "../lib/faq";

export async function loader({ request }) {
  const { admin, session } = await authenticate.public.appProxy(request);
  if (!admin || !session) return new Response(null, { status: 403 });
  const [{ config }, { settings }] = await Promise.all([loadFaq(session.shop), loadSettings(admin)]);
  if (!config.enabled || config.mode === "direct" || !/^\d{7,15}$/.test(settings.waNumber)) {
    return new Response(null, { status: 404 });
  }
  const path = new URL(request.url).searchParams.get("page")?.slice(0, 300) ?? "/";
  return Response.json(publicFaqConfig(config, settings.plan === "premium", path), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
