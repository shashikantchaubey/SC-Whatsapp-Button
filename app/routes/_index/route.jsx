import { redirect, useLoaderData } from "react-router";

// Public landing page at the app URL. Shopify requires apps to start from
// Shopify-owned surfaces, so there is NO shop-domain form here: merchants
// install from the App Store and open the app from their Shopify admin.
export const loader = async ({ request }) => {
  const url = new URL(request.url);

  // Opened from the Shopify admin (embedded/OAuth redirects carry ?shop=).
  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }
  return {};
};

export const meta = () => [{ title: "SC Whatsapp Button" }];

const css = `
  body{margin:0;background:#f6f6f7;color:#1a1a1a;font:16px/1.6 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
  main{max-width:640px;margin:0 auto;padding:72px 20px}
  h1{font-size:32px;line-height:1.2;margin:0 0 12px}
  p{margin:0 0 14px}
  ul{padding-left:22px;margin:0 0 22px}
  a{color:#005bd3}
`;

export default function Index() {
  useLoaderData();
  return (
    <main>
      <style>{css}</style>
      <h1>SC Whatsapp Button</h1>
      <p>
        Add a WhatsApp chat button to your Shopify store so customers can
        message you in one tap.
      </p>
      <ul>
        <li>Set up with just your phone number</li>
        <li>Pre-filled message, with separate desktop and mobile positions</li>
        <li>Optional Smart Messages with product details</li>
      </ul>
      <p>
        To use the app, install it from the Shopify App Store and open it from
        your Shopify admin.
      </p>
      <p>
        <a href="/privacy">Privacy policy</a>
      </p>
    </main>
  );
}
