import { authenticate } from "../shopify.server";
import { getPlan } from "../lib/billing.server";
import { setPlan } from "../lib/settings.server";

// Fires when a subscription is created, trialed, cancelled, expired, etc.
// Re-reads the real state from Shopify instead of trusting the payload.
export const action = async ({ request }) => {
  const { shop, admin, topic } = await authenticate.webhook(request);
  console.log(`Received ${topic} webhook for ${shop}`);

  // admin is undefined if the app was already uninstalled.
  if (admin) {
    const error = await setPlan(admin, await getPlan(admin));
    if (error) console.error(`Failed to sync plan for ${shop}: ${error}`);
  }
  return new Response();
};
