import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { getActiveSubscription, pricingUrl } from "../lib/billing.server";
import {
  FREE_FEATURES,
  PREMIUM_FEATURES,
  PREMIUM_MONTHLY,
  PREMIUM_YEARLY,
  TRIAL_DAYS,
} from "../lib/plans";

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const subscription = await getActiveSubscription(admin);
  return {
    isPremium: Boolean(subscription),
    onTrial: Boolean(subscription?.trialDays),
    pricingUrl: pricingUrl(session.shop),
  };
};

function PlanCard({ name, price, note, features, current, action }) {
  return (
    <s-section>
      <s-stack direction="block" gap="base">
        <s-stack direction="inline" gap="small" alignItems="center">
          <s-heading>{name}</s-heading>
          {current && <s-badge tone="success">Current plan</s-badge>}
        </s-stack>
        <s-heading>{price}</s-heading>
        <s-text color="subdued">{note}</s-text>
        <s-unordered-list>
          {features.map((f) => (
            <s-list-item key={f}>{f}</s-list-item>
          ))}
        </s-unordered-list>
        {action}
      </s-stack>
    </s-section>
  );
}

export default function Plans() {
  const { isPremium, onTrial, pricingUrl: url } = useLoaderData();
  const yearlySaving = Math.round((1 - PREMIUM_YEARLY / (PREMIUM_MONTHLY * 12)) * 100);

  return (
    <s-page heading="Plans">
      {!url && (
        <s-banner tone="warning" heading="Pricing link not configured">
          Set SHOPIFY_APP_HANDLE in your .env file (your app&apos;s handle from
          the Partner Dashboard), then restart the dev server.
        </s-banner>
      )}
      <s-grid gridTemplateColumns="repeat(auto-fit, minmax(260px, 1fr))" gap="base">
        <PlanCard
          name="Free"
          price="$0"
          note="Everything you need to start chatting."
          features={FREE_FEATURES}
          current={!isPremium}
          action={
            isPremium && url ? (
              <s-button href={url} target="_top">
                Switch to Free
              </s-button>
            ) : null
          }
        />
        <PlanCard
          name="Premium"
          price={`$${PREMIUM_MONTHLY}/month`}
          note={`Or $${PREMIUM_YEARLY.toFixed(2)}/year (save ${yearlySaving}%). ${TRIAL_DAYS}-day free trial.`}
          features={PREMIUM_FEATURES}
          current={isPremium}
          action={
            <s-button
              variant={isPremium ? "secondary" : "primary"}
              {...(url ? { href: url, target: "_top" } : { disabled: true })}
            >
              {isPremium
                ? "Manage plan"
                : `Start ${TRIAL_DAYS}-day free trial`}
            </s-button>
          }
        />
      </s-grid>
      {onTrial && (
        <s-banner tone="info">
          You&apos;re on your free trial. Premium features are active.
        </s-banner>
      )}
      <s-section slot="aside" heading="Billing">
        <s-paragraph>
          Plans are billed by Shopify on your regular Shopify invoice. You can
          change or cancel any time. If you cancel, your button keeps working
          on the Free plan.
        </s-paragraph>
      </s-section>
    </s-page>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);
