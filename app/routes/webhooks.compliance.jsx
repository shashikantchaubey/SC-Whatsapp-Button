import { authenticate } from "../shopify.server";
import db from "../db.server";

// Mandatory privacy webhooks. authenticate.webhook verifies the HMAC and
// returns 401 for invalid requests.
//
// Analytics uses a random browser identifier and does not associate events
// with Shopify customer IDs. Shop redaction clears all rows for the shop.
export const action = async ({ request }) => {
  const { shop, topic } = await authenticate.webhook(request);
  console.log(`Received ${topic} webhook for ${shop}`);

  if (topic === "SHOP_REDACT") {
    await db.$transaction([
      db.session.deleteMany({ where: { shop } }),
      db.storefrontEvent.deleteMany({ where: { shop } }),
      db.faqConfiguration.deleteMany({ where: { shop } }),
    ]);
  }
  return new Response();
};
