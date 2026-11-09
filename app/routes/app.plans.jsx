import { useEffect } from "react";
import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { pricingUrl } from "../lib/billing.server";

// There is no plans page in this app: Shopify hosts it (Shopify App Pricing).
// The left-menu "Plans" item lands here only to hop out of the embedded frame.
// A server-side redirect() from a menu click returns a 401 that App Bridge
// doesn't always follow, so the browser opens the URL at the top level instead
// (App Bridge handles window.open(url, "_top") inside the Shopify admin).
export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  return { url: pricingUrl(session.shop) };
};

export default function Plans() {
  const { url } = useLoaderData();

  useEffect(() => {
    if (url) window.open(url, "_top");
  }, [url]);

  return (
    <s-page heading="Plans">
      <s-section>
        {url ? (
          <s-stack direction="block" gap="base">
            <s-stack direction="inline" gap="small" alignItems="center">
              <s-spinner accessibilityLabel="Opening plans" />
              <s-text>Opening Shopify&apos;s plan page…</s-text>
            </s-stack>
            <s-box>
              <s-button href={url} target="_top">
                Open plans
              </s-button>
            </s-box>
          </s-stack>
        ) : (
          <s-banner tone="warning" heading="Plans link not configured">
            Set SHOPIFY_APP_HANDLE for this app, then reload.
          </s-banner>
        )}
      </s-section>
    </s-page>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);
