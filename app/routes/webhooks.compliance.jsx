import { authenticate } from "../shopify.server";
import db from "../db.server";

// Mandatory privacy webhooks. authenticate.webhook verifies the HMAC and
// returns 401 for invalid requests.
//
// This app stores NO customer personal data (only a session table keyed by
// shop and a settings metafield), so data_request and customers/redact have
// nothing to return or delete. shop/redact (48h after uninstall) removes any
// remaining shop rows.
export const action = async ({ request }) => {
  const { shop, topic } = await authenticate.webhook(request);
  console.log(`Received ${topic} webhook for ${shop}`);

  if (topic === "SHOP_REDACT") {
    await db.session.deleteMany({ where: { shop } });
  }
  return new Response();
};
