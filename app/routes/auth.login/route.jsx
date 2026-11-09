import { redirect } from "react-router";

// The Shopify library sends unauthenticated visitors here. This app uses
// Shopify managed install + token exchange, so there is no login to perform and
// NO shop-domain form (App Store requirement 2.3.1): merchants always arrive
// from the Shopify admin.
export const loader = async ({ request }) => {
  const url = new URL(request.url);
  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }
  return {};
};

export default function Auth() {
  return (
    <main style={{ maxWidth: 560, margin: "72px auto", padding: "0 20px", font: "16px/1.6 system-ui, sans-serif" }}>
      <h1 style={{ fontSize: 26, margin: "0 0 12px" }}>SC Whatsapp Button</h1>
      <p>Please open this app from your Shopify admin (Apps &gt; SC Whatsapp Button).</p>
    </main>
  );
}
