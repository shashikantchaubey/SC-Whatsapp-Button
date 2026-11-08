import { authenticate } from "../shopify.server";
import { pricingUrl } from "../lib/billing.server";

// There is no plans page in this app: Shopify hosts it (Shopify App Pricing).
// This route exists only so the left-menu "Plans" item can open Shopify's page.
// `target: "_top"` breaks out of the embedded iframe to the Shopify admin.
export const loader = async ({ request }) => {
  const { redirect, session } = await authenticate.admin(request);
  const url = pricingUrl(session.shop);
  // No SHOPIFY_APP_HANDLE configured: fall back to the settings page.
  if (!url) return redirect("/app");
  return redirect(url, { target: "_top" });
};
