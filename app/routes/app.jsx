import { Outlet, useLoaderData, useNavigation, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { authenticate } from "../shopify.server";
import "../styles/admin.css";
import "../../extensions/whatsapp-button/assets/whatsapp-bubbles.css";

export const loader = async ({ request }) => {
  await authenticate.admin(request);

  // eslint-disable-next-line no-undef
  return { apiKey: process.env.SHOPIFY_API_KEY || "" };
};

export default function App() {
  const { apiKey } = useLoaderData();
  const navigation = useNavigation();
  // Spinner only for real page-to-page navigations (location is unset during
  // background revalidation, which must not unmount the form and lose edits).
  const loading = navigation.state === "loading" && Boolean(navigation.location);

  return (
    <AppProvider embedded apiKey={apiKey}>
      <s-app-nav>
        <s-link href="/app">Settings</s-link>
        <s-link href="/app/analytics">Analytics</s-link>
        <s-link href="/app/faq">Smart FAQ</s-link>
        <s-link href="/app/plans">Plans</s-link>
        <s-link href="/app/help">Help</s-link>
      </s-app-nav>
      <div className="wa-admin">
        {loading ? (
          <s-page>
            <s-section>
              <s-stack alignItems="center">
                <s-spinner accessibilityLabel="Loading" size="large" />
              </s-stack>
            </s-section>
          </s-page>
        ) : (
          <Outlet />
        )}
      </div>
    </AppProvider>
  );
}

// Shopify needs React Router to catch some thrown responses, so that their headers are included in the response.
export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
