/**
 * Server-only helpers: read/write the settings metafield on the AppInstallation.
 * App-data metafields need no access scope when the app writes its own.
 */
import {
  METAFIELD_KEY,
  METAFIELD_NAMESPACE,
  PLAN_FREE,
  withDefaults,
} from "./settings";

const READ_QUERY = `#graphql
  query WhatsAppSettings {
    currentAppInstallation {
      id
      metafield(namespace: "${METAFIELD_NAMESPACE}", key: "${METAFIELD_KEY}") {
        jsonValue
      }
    }
  }`;

const SET_MUTATION = `#graphql
  mutation SaveWhatsAppSettings($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) {
      userErrors { field message }
    }
  }`;

/** Returns { installationId, settings } with defaults applied. */
export async function loadSettings(admin) {
  const res = await admin.graphql(READ_QUERY);
  const { data } = await res.json();
  const inst = data.currentAppInstallation;
  return {
    installationId: inst.id,
    settings: withDefaults(inst.metafield?.jsonValue),
  };
}

/** Persists a full, already-sanitized settings object. Returns an error string or null. */
export async function saveSettings(admin, installationId, settings) {
  const res = await admin.graphql(SET_MUTATION, {
    variables: {
      metafields: [
        {
          ownerId: installationId,
          namespace: METAFIELD_NAMESPACE,
          key: METAFIELD_KEY,
          type: "json",
          value: JSON.stringify(settings),
        },
      ],
    },
  });
  const { data } = await res.json();
  return data.metafieldsSet.userErrors[0]?.message ?? null;
}

export async function saveFaqLaunch(admin, installationId, launch) {
  const response = await admin.graphql(SET_MUTATION, {
    variables: { metafields: [{
      ownerId: installationId, namespace: METAFIELD_NAMESPACE, key: "faq_launch",
      type: "json", value: JSON.stringify(launch),
    }] },
  });
  const { data } = await response.json();
  return data.metafieldsSet.userErrors[0]?.message ?? null;
}

/**
 * Billing-driven plan change (APP_SUBSCRIPTIONS_UPDATE webhook).
 * Only flips `plan`; stored premium content is kept so an upgrade restores it,
 * while the storefront ignores it on the free plan.
 */
export async function setPlan(admin, plan) {
  const { installationId, settings } = await loadSettings(admin);
  if (settings.plan === plan) return null;
  return saveSettings(admin, installationId, { ...settings, plan });
}

export { PLAN_FREE };

/**
 * Published store languages (needs the read_locales scope).
 * Returns [] on any failure so the multilingual section simply hides.
 */
export async function loadPublishedLocales(admin) {
  try {
    const res = await admin.graphql(`#graphql
      query ShopLocales {
        shopLocales { locale name primary published }
      }`);
    const { data } = await res.json();
    return (data?.shopLocales ?? [])
      .filter((l) => l.published)
      .map(({ locale, name, primary }) => ({ locale, name, primary }));
  } catch {
    return [];
  }
}
