import { useEffect, useMemo, useState } from "react";
import { useFetcher, useLoaderData, useRevalidator } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { getPlan, pricingUrl } from "../lib/billing.server";
import { isEmbedEnabled } from "../lib/theme.server";
import { loadPublishedLocales, loadSettings, saveSettings } from "../lib/settings.server";
import {
  ICON_STYLES,
  LIMITS,
  isDirty,
  sanitizeSettings,
  validatePhone,
} from "../lib/settings";
import { ICON_STYLE_DEFS } from "../lib/icons";
import { findCountry } from "../lib/countries";
import { CountryPicker } from "../components/CountryPicker";
import { WhatsAppPreview } from "../components/WhatsAppPreview";
import { DeviceToggle } from "../components/DeviceToggle";
import { WhatsAppButtonVisual } from "../components/WhatsAppButtonVisual";
import { SmartMessageField } from "../components/SmartMessageField";
import { OrderSettings } from "../components/OrderSettings";
import { renderExample, stripVariables } from "../lib/messages";

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const [{ installationId, settings }, plan, locales, embedEnabled] =
    await Promise.all([
      loadSettings(admin),
      getPlan(admin),
      loadPublishedLocales(admin),
      isEmbedEnabled(admin),
    ]);

  // Self-heal: the storefront reads the plan from the stored settings, which the
  // subscription webhook normally updates. If it is stale (missed webhook, plan
  // changed while we were offline), correct it now so the button follows billing.
  if (settings.plan !== plan) {
    const error = await saveSettings(admin, installationId, { ...settings, plan });
    if (error) console.error(`Failed to sync plan on load: ${error}`);
  }

  return {
    locales,
    embedEnabled, // true | false | null (unknown)
    // Shopify-hosted plan picker (Managed Pricing); null if SHOPIFY_APP_HANDLE is unset.
    upgradeUrl: pricingUrl(session.shop),
    // eslint-disable-next-line no-undef
    apiKey: process.env.SHOPIFY_API_KEY || "",
    shop: session.shop,
    settings: { ...settings, plan },
  };
};

export const action = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const input = await request.json();

  // Hide the setup checklist for good.
  if (input.intent === "dismiss-onboarding") {
    const { installationId, settings } = await loadSettings(admin);
    const error = await saveSettings(admin, installationId, {
      ...settings,
      onboardingDismissed: true,
    });
    return error ? { error } : { dismissed: true };
  }

  // Plan always comes from Shopify billing, never from the client.
  const [{ installationId, settings: existing }, plan] = await Promise.all([
    loadSettings(admin),
    getPlan(admin),
  ]);
  const next = sanitizeSettings(input, { plan, existing });
  if (typeof input.reviewUrl === "string" && input.reviewUrl.trim() && !next.reviewUrl) {
    return { error: "Enter a complete HTTPS URL for the review link, or leave it blank." };
  }

  if (next.enabled || next.order.enabled || next.phone) {
    const phoneError = validatePhone(next.countryCode, next.phone);
    if (phoneError) return { error: phoneError };
  }

  const error = await saveSettings(admin, installationId, next);
  if (error) return { error };
  return { saved: true, settings: next };
};

const POSITION_LABELS = {
  "bottom-right": "Bottom right",
  "bottom-left": "Bottom left",
};

export default function Settings() {
  const { settings: initial, shop, apiKey, locales, embedEnabled, upgradeUrl } =
    useLoaderData();
  const fetcher = useFetcher();
  const dismissFetcher = useFetcher();
  const revalidator = useRevalidator();
  const shopify = useAppBridge();

  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(initial);
  const [device, setDevice] = useState("desktop");
  const [phoneTouched, setPhoneTouched] = useState(false);
  // Premium: one extra message/label per non-primary published language.
  const otherLocales = locales.filter((l) => !l.primary);
  const [lang, setLang] = useState(otherLocales[0]?.locale ?? "");
  const locked = initial.plan !== "premium"; // server-verified plan
  const setTranslation = (locale, patch) =>
    setForm((f) => ({
      ...f,
      translations: {
        ...f.translations,
        [locale]: { message: "", label: "", ...f.translations[locale], ...patch },
      },
    }));

  // Re-check the theme when the merchant returns from the theme editor.
  useEffect(() => {
    const onFocus = () => revalidator.revalidate();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [revalidator]);

  const saving = fetcher.state !== "idle";
  const dirty = useMemo(() => isDirty(form, saved), [form, saved]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setPos = (key, patch) =>
    setForm((f) => ({
      ...f,
      position: { ...f.position, [key]: { ...f.position[key], ...patch } },
    }));

  // Phone validation is shown after the first edit; an empty, enabled form is
  // only flagged on save so a fresh install isn't greeted with an error.
  const phoneError =
    phoneTouched || form.phone ? validatePhone(form.countryCode, form.phone) : null;
  const serverError = fetcher.data?.error;
  const waNumber = form.countryCode + form.phone.replace(/\D/g, "");
  // "Test this number" opens WhatsApp with your message. Premium shows a sample
  // product in place of the variables; Free sends the message without them.
  const testText = locked ? stripVariables(form.message) : renderExample(form.message);
  const testUrl = `https://wa.me/${waNumber}${
    testText ? `?text=${encodeURIComponent(testText)}` : ""
  }`;
  const country = findCountry(form.countryCode, form.countryIso);

  // Contextual save bar: appears only when there are unsaved changes.
  useEffect(() => {
    if (dirty) shopify.saveBar.show("wa-save-bar");
    else shopify.saveBar.hide("wa-save-bar");
  }, [dirty, shopify]);

  useEffect(() => {
    if (fetcher.data?.saved) {
      setSaved(fetcher.data.settings);
      // Adopt exactly what the server stored, so the form and the saved copy match.
      setForm((f) => ({ ...fetcher.data.settings, plan: f.plan }));
      shopify.toast.show("Settings saved");
    }
  }, [fetcher.data, shopify]);

  const save = () => {
    setPhoneTouched(true);
    const primary = locales.find((l) => l.primary)?.locale;
    fetcher.submit(primary ? { ...form, primaryLocale: primary } : form, { method: "POST", encType: "application/json" });
  };
  const discard = () => {
    setForm(saved);
    setPhoneTouched(false);
  };

  // ---- Onboarding (uses SAVED data, not unsaved edits) ----
  const numberDone = !validatePhone(saved.countryCode, saved.phone);
  const embedDone = embedEnabled === true;
  const allDone = numberDone && embedDone;
  const dismissed = initial.onboardingDismissed || dismissFetcher.data?.dismissed;
  const doneCount = (numberDone ? 1 : 0) + (embedDone ? 1 : 0) + (allDone ? 1 : 0);
  const mark = (done) => (done ? "✅" : "⬜");

  const embedUrl = `https://${shop}/admin/themes/current/editor?context=apps&activateAppId=${apiKey}/whatsapp-button`;

  return (
    <s-page heading="WhatsApp chat button">
      <ui-save-bar id="wa-save-bar">
        <button
          variant="primary"
          onClick={save}
          {...(saving ? { loading: "" } : {})}
        >
          Save
        </button>
        <button onClick={discard}>Discard</button>
      </ui-save-bar>

      {serverError && <s-banner tone="critical">{serverError}</s-banner>}

      {/* Setup checklist: hides when dismissed */}
      {!dismissed && (
        <s-section heading={allDone ? "You're all set! 🎉" : "Get your button live in 2 minutes"}>
          <s-stack direction="block" gap="base">
            <s-text color="subdued">{doneCount} of 3 steps complete</s-text>
            <s-text>{mark(numberDone)} Step 1: Enter your WhatsApp number{numberDone ? "" : " (below)"}</s-text>
            <s-stack direction="inline" gap="base" alignItems="center">
              <s-text>{mark(embedDone)} Step 2: Enable the app in your theme</s-text>
              {!embedDone && (
                <s-button href={embedUrl} target="_blank">
                  Enable in theme editor
                </s-button>
              )}
            </s-stack>
            <s-stack direction="inline" gap="base" alignItems="center">
              <s-text>{mark(allDone)} Step 3: Done! See it on your store</s-text>
              {allDone && (
                <s-button href={`https://${shop}`} target="_blank">
                  View my store
                </s-button>
              )}
            </s-stack>
            <s-box>
              <s-button
                variant="tertiary"
                onClick={() =>
                  dismissFetcher.submit(
                    { intent: "dismiss-onboarding" },
                    { method: "POST", encType: "application/json" },
                  )
                }
              >
                Dismiss
              </s-button>
            </s-box>
          </s-stack>
        </s-section>
      )}

      {/* Warning when the embed is off (checklist already covers this while visible) */}
      {dismissed && numberDone && embedEnabled === false && (
        <s-banner tone="warning" heading="Your WhatsApp button isn't showing on your store">
          <s-paragraph>The app embed is turned off in your live theme.</s-paragraph>
          <s-button slot="secondary-actions" href={embedUrl} target="_blank">
            Enable
          </s-button>
        </s-banner>
      )}

      {/* 6. Enable / disable */}
      <s-section>
        <s-switch
          label="Show the WhatsApp button on my store"
          details="Turn off to hide the button without losing your settings."
          checked={form.enabled}
          onChange={(e) => set({ enabled: e.currentTarget.checked })}
        />
      </s-section>

      {/* 1. WhatsApp number */}
      <s-section heading="WhatsApp number">
        <s-stack direction="block" gap="base">
          <s-stack direction="inline" gap="small" alignItems="end">
            <CountryPicker
              value={country?.iso ?? ""}
              onChange={(c) => set({ countryCode: c.dial, countryIso: c.iso })}
            />
            <s-box inlineSize="100%">
              <s-text-field
                label="Phone number"
                placeholder="98765 43210"
                inputMode="tel"
                value={form.phone}
                error={phoneError ?? undefined}
                details="Your number without the country code or leading 0."
                onInput={(e) => {
                  setPhoneTouched(true);
                  set({ phone: e.currentTarget.value.replace(/\D/g, "") });
                }}
              />
            </s-box>
          </s-stack>
          <s-box>
            <s-button
              href={testUrl}
              target="_blank"
              disabled={!!validatePhone(form.countryCode, form.phone)}
            >
              Test this number
            </s-button>
          </s-box>
          {!locked && form.message.includes("{") && (
            <s-text color="subdued">
              The test message uses a sample product. On your store, a shopper
              on a product page sends that product&apos;s real name, price and
              variant.
            </s-text>
          )}
        </s-stack>
      </s-section>

      {/* 2. Icon selection */}
      <OrderSettings form={form} set={set} apiKey={apiKey} shop={shop} />

      <s-section heading="Storefront analytics">
        <s-stack direction="block" gap="base">
          <s-switch label="Collect storefront analytics" checked={form.analyticsEnabled}
            details="The live theme must have the app embed enabled. Events are collected when Shopify allows analytics."
            onChange={(event) => set({ analyticsEnabled: event.currentTarget.checked })} />
          <s-link href="/app/analytics">View analytics</s-link>
        </s-stack>
      </s-section>

      <s-section heading="Button style">
        <s-grid gridTemplateColumns="repeat(auto-fill, minmax(120px, 1fr))" gap="base">
          {ICON_STYLES.map((key) => {
            const selected = form.icon === key;
            return (
              <s-clickable
                key={key}
                onClick={() => set({ icon: key })}
                accessibilityLabel={`${ICON_STYLE_DEFS[key].name}${selected ? " (selected)" : ""}`}
                border="base"
                borderWidth={selected ? "large" : "base"}
                borderColor={selected ? "strong" : "base"}
                borderRadius="base"
                padding="base"
                background={selected ? "subdued" : "base"}
              >
                <s-stack direction="block" gap="small-200" alignItems="center">
                  <WhatsAppButtonVisual icon={key} px={48} />
                  <s-text type={selected ? "strong" : undefined}>
                    {ICON_STYLE_DEFS[key].name}
                  </s-text>
                </s-stack>
              </s-clickable>
            );
          })}
        </s-grid>
      </s-section>

      {/* 3. Preset message (+ Premium variable chips) */}
      <s-section heading="Message">
        <SmartMessageField
          label="Message customers send when they click the button"
          value={form.message}
          onChange={(message) => set({ message })}
          locked={locked}
        />
      </s-section>

      {/* Premium: Smart Messages. Shown (locked) on the free plan to drive upgrades. */}
      <s-section heading={locked ? "Smart Messages (Premium)" : "Smart Messages"}>
        <s-stack direction="block" gap="base">
          {locked && (
            <s-banner tone="info" heading="Upgrade to unlock Smart Messages">
              <s-paragraph>
                Insert the product name, price, variant, link or cart total into
                the message, and reply in each shopper&apos;s language.
              </s-paragraph>
              {upgradeUrl && (
                <s-button slot="secondary-actions" href={upgradeUrl} target="_top">
                  Upgrade
                </s-button>
              )}
            </s-banner>
          )}

          <s-text-area
            label="Message for non-product pages"
            details="Used on pages without a product, like the home page. Leave empty to use the main message."
            rows={2}
            maxLength={LIMITS.message}
            disabled={locked}
            value={form.fallbackMessage}
            onInput={(e) => set({ fallbackMessage: e.currentTarget.value })}
          />

          {/* Hidden entirely for single-language stores */}
          {otherLocales.length > 0 && (
            <s-stack direction="block" gap="base">
              <s-divider />
              <s-stack direction="inline" gap="small-200" alignItems="center">
                {locked && <s-icon type="lock" />}
                <s-heading>Languages</s-heading>
              </s-stack>
              <s-paragraph>
                Your main message is used for{" "}
                {locales.find((l) => l.primary)?.name ?? "your main language"}.
                Shoppers browsing in another language get that language&apos;s
                message, or the main one if it&apos;s empty.
              </s-paragraph>
              <s-select
                label="Language"
                value={lang}
                disabled={locked}
                onChange={(e) => setLang(e.currentTarget.value)}
              >
                {otherLocales.map((l) => (
                  <s-option key={l.locale} value={l.locale}>
                    {l.name}
                    {form.translations[l.locale]?.message ? " ✓" : ""}
                  </s-option>
                ))}
              </s-select>
              {lang && (
                <s-stack direction="block" gap="base" key={lang}>
                  <SmartMessageField
                    label="Message in this language"
                    value={form.translations[lang]?.message ?? ""}
                    onChange={(message) => setTranslation(lang, { message })}
                    locked={locked}
                    placeholder={form.message}
                  />
                  <s-text-field
                    label="Button text in this language (optional)"
                    disabled={locked}
                    maxLength={LIMITS.label}
                    placeholder={form.label}
                    value={form.translations[lang]?.label ?? ""}
                    onInput={(e) => setTranslation(lang, { label: e.currentTarget.value })}
                  />
                </s-stack>
              )}
            </s-stack>
          )}
        </s-stack>
      </s-section>

      {/* 4. Position (per device) */}
      <s-section heading="Button position">
        <s-stack direction="block" gap="base">
          <DeviceToggle value={device} onChange={setDevice} />

          <s-select
            label={`Position on ${device}`}
            value={form.position[device].preset}
            onChange={(e) => setPos(device, { preset: e.currentTarget.value })}
          >
            {Object.entries(POSITION_LABELS).map(([value, text]) => (
              <s-option key={value} value={value}>
                {text}
              </s-option>
            ))}
          </s-select>

          <s-switch
            label="Custom position"
            checked={form.position[device].custom}
            onChange={(e) => setPos(device, { custom: e.currentTarget.checked })}
          />
          {form.position[device].custom && (
            <s-grid gridTemplateColumns="1fr 1fr" gap="base">
              <s-number-field
                label="Distance from bottom (px)"
                min={0}
                max={LIMITS.offset}
                value={String(form.position[device].bottom)}
                onInput={(e) =>
                  setPos(device, { bottom: Number(e.currentTarget.value) || 0 })
                }
              />
              <s-number-field
                label="Distance from side (px)"
                min={0}
                max={LIMITS.offset}
                value={String(form.position[device].side)}
                onInput={(e) =>
                  setPos(device, { side: Number(e.currentTarget.value) || 0 })
                }
              />
            </s-grid>
          )}
        </s-stack>
      </s-section>

      {/* 5. Basic look */}
      <s-section heading="Look and visibility">
        <s-stack direction="block" gap="base">
          <s-select
            label="Button size"
            value={form.size}
            onChange={(e) => set({ size: e.currentTarget.value })}
          >
            <s-option value="small">Small</s-option>
            <s-option value="medium">Medium</s-option>
            <s-option value="large">Large</s-option>
          </s-select>
          <s-text-field
            label="Label text (optional)"
            placeholder="Chat with us"
            maxLength={LIMITS.label}
            value={form.label}
            onInput={(e) => set({ label: e.currentTarget.value })}
          />
          <s-stack direction="block" gap="small-200">
            <s-text type="strong">Show on</s-text>
            <s-checkbox
              label="Desktop"
              checked={form.showDesktop}
              onChange={(e) => set({ showDesktop: e.currentTarget.checked })}
            />
            <s-checkbox
              label="Mobile"
              checked={form.showMobile}
              onChange={(e) => set({ showMobile: e.currentTarget.checked })}
            />
          </s-stack>
        </s-stack>
      </s-section>

      {/* 7. Live preview (aside: right on wide screens, below on small) */}
      <s-section slot="aside" heading="Live preview">
        <WhatsAppPreview settings={form} device={device} onDeviceChange={setDevice} />
      </s-section>

      {/* Plan: Shopify hosts the plan page; this is the way to upgrade, downgrade or cancel */}
      <s-section slot="aside" heading="Your plan">
        <s-stack direction="block" gap="base">
          <s-text>
            {locked
              ? "You're on the free plan."
              : "You're on the Premium plan. Smart Messages are unlocked."}
          </s-text>
          {upgradeUrl && (
            <s-box>
              <s-button href={upgradeUrl} target="_top">
                {locked ? "Upgrade plan" : "Change or cancel plan"}
              </s-button>
            </s-box>
          )}
        </s-stack>
      </s-section>
    </s-page>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);
