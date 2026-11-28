import { useLoaderData } from "react-router";

// Public page (no Shopify auth): linked from the App Store listing.
// Keep this text in sync with what the app actually stores. If you add a
// database table, a new API scope, analytics or a new service provider,
// update this policy and the date below.
const LAST_UPDATED = "November 29, 2026";

export const meta = () => [
  { title: "Privacy Policy – SC Whatsapp Button" },
  { name: "robots", content: "index, follow" },
];

export const loader = async () => ({
  // eslint-disable-next-line no-undef
  email: process.env.SUPPORT_EMAIL || "",
  // eslint-disable-next-line no-undef
  business: process.env.BUSINESS_NAME || "Theme_Verse",
});

const css = `
  body{margin:0;background:#fff;color:#1a1a1a;font:16px/1.65 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
  main{max-width:760px;margin:0 auto;padding:48px 20px 96px}
  h1{font-size:34px;line-height:1.2;margin:0 0 8px}
  h2{font-size:21px;margin:40px 0 8px}
  p,li{margin:8px 0}
  ul{padding-left:22px}
  .muted{color:#5c5f62}
  a{color:#005bd3}
`;

export default function Privacy() {
  const { email, business } = useLoaderData();
  const contact = email ? (
    <a href={`mailto:${email}`}>{email}</a>
  ) : (
    "the support contact on our Shopify App Store listing"
  );

  return (
    <main>
      <style>{css}</style>
      <h1>Privacy Policy</h1>
      <p className="muted">SC Whatsapp Button · Last updated: {LAST_UPDATED}</p>

      <p>
        This policy explains what information the SC Whatsapp Button app (“the
        app”, “we”) collects, how it is used, and the choices you have. The app
        is provided by {business}.
      </p>

      <h2>1. What the app does</h2>
      <p>
        The app adds a WhatsApp chat button to a merchant’s Shopify online
        store. When a shopper taps the button, WhatsApp opens in a new tab with
        a message already filled in.
      </p>

      <h2>2. Information we collect from merchants</h2>
      <p>When you install and use the app, we process:</p>
      <ul>
        <li>
          <strong>Store details and access credentials:</strong> your store’s
          myshopify.com domain, the access token Shopify issues to the app, and
          the permissions granted. This is stored in our database so the app can
          work with your store.
        </li>
        <li>
          <strong>Your button settings:</strong> your WhatsApp business number,
          message text, button label, icon style, size, position, language
          messages, and your plan status. These are stored in your own Shopify
          store (as app data attached to the app installation), not in our
          database.
        </li>
        <li>
          <strong>Theme status:</strong> to tell you whether the app embed is
          turned on, the app reads one theme settings file (
          <code>config/settings_data.json</code>) from your live theme. We do
          not copy, store or modify your theme code.
        </li>
        <li>
          <strong>Store languages:</strong> we read the list of your published
          languages so you can write messages for each one.
        </li>
        <li>
          <strong>Billing status:</strong> whether you have an active
          subscription. Payments are handled entirely by Shopify; we never see
          your payment details.
        </li>
      </ul>

      <h2>3. Information about your customers (shoppers)</h2>
      <p>
        The storefront buttons build the prefilled message in the shopper’s
        browser. Product and cart details used for that message go into the
        WhatsApp link. We do not receive the prefilled message or its contents.
      </p>
      <p>
        Merchants can enable storefront analytics. When Shopify’s Customer
        Privacy API permits analytics, the app records visits and clicks on
        the chat, order, and review links, plus FAQ widget opens, predefined
        FAQ selections, and clicks from FAQ answers to WhatsApp. We store a
        question identifier for FAQ activity, along with the date and a
        mobile or desktop category based on screen width. It uses a random
        browser identifier stored locally for up to 30 days and stores a
        shop-specific hash of that identifier in the database. Campaign source,
        medium, and campaign tags are recorded when Shopify permits marketing
        processing. The app does not associate analytics with Shopify customer
        IDs or store WhatsApp conversations.
      </p>
      <p>
        The FAQ widget keeps recently selected predefined questions in the
        shopper’s browser session so answers remain visible across pages.
        This session history contains question identifiers and is separate
        from the merchant’s optional analytics.
      </p>

      <h2>4. WhatsApp</h2>
      <p>
        The WhatsApp number you enter is visible to shoppers, because it is part
        of the chat link. When a shopper taps the button they leave your store
        and continue in WhatsApp, which is operated by Meta. Meta’s own terms
        and privacy policy apply to that conversation. We are not part of it and
        cannot see it.
      </p>

      <h2>5. How we use information</h2>
      <ul>
        <li>To provide, secure and maintain the app.</li>
        <li>To show your saved settings on your storefront.</li>
        <li>To enable the Premium features you have subscribed to.</li>
        <li>To report storefront button usage to the merchant when enabled.</li>
        <li>To respond to support requests you send us.</li>
      </ul>
      <p>We do not sell your information or use it for advertising.</p>

      <h2>6. Service providers and where data is stored</h2>
      <p>We rely on these providers to run the app:</p>
      <ul>
        <li>
          <strong>Shopify</strong>: the platform the app runs on; also stores
          your button settings.
        </li>
        <li>
          <strong>Netlify</strong>: hosts the app. Like most hosts, it keeps
          technical request logs (such as IP address and requested URL) for
          security and operations.
        </li>
        <li>
          <strong>Neon</strong>: the database that holds session data and
          optional storefront analytics, hosted on Amazon Web Services.
        </li>
      </ul>
      <p>
        These providers may process data in the United States or other
        countries. We share information only with them and only as needed to
        run the app, or where the law requires it.
      </p>

      <h2>7. Retention and deletion</h2>
      <ul>
        <li>
          When you uninstall the app, we delete the session data for your store
          from our database.
        </li>
        <li>
          Shopify also tells us to erase any remaining store data 48 hours
          after uninstall, and we act on that request.
        </li>
        <li>
          Your button settings live in your Shopify store; we keep no separate
          copy.
        </li>
        <li>
          Hosting providers may keep operational logs for a limited time under
          their own policies.
        </li>
      </ul>

      <h2>8. Shopify privacy requests</h2>
      <p>
        The app responds to Shopify’s mandatory privacy requests (customer data
        request, customer erasure, and shop erasure). We erase storefront
        analytics on shop erasure. The app cannot look up individual browser
        events by Shopify customer ID.
      </p>

      <h2>9. Security</h2>
      <p>
        Traffic to the app uses HTTPS. Access tokens and database credentials
        are kept in access-controlled configuration and are never exposed in the
        storefront. No method of storage is perfectly secure, but we limit what
        we hold to what the app needs.
      </p>

      <h2>10. Your rights</h2>
      <p>
        Depending on where you live (for example under the GDPR or CCPA), you
        may have the right to access, correct or delete the information we hold
        about you, or to object to certain processing. Contact us using the
        details below and we will respond within a reasonable time. You can also
        remove the app’s access at any time by uninstalling it.
      </p>

      <h2>11. Children</h2>
      <p>
        The app is intended for businesses and is not directed to children.
      </p>

      <h2>12. Changes to this policy</h2>
      <p>
        We may update this policy. The “Last updated” date above shows the
        latest version. Material changes will be reflected here.
      </p>

      <h2>13. Contact</h2>
      <p>Questions about this policy or your data: {contact}.</p>
    </main>
  );
}
