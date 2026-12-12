# WhatsApp Chat Button (Shopify app)

Adds a WhatsApp chat button to a store via a **theme app embed** (no ScriptTags).
Merchants enter a phone number, switch the embed on, and they're done.

- **Free:** number, 6 icon styles, preset message, separate desktop/mobile positions, size, label, live preview, and per-language button labels and messages.
- **Premium ($5/month, 7-day trial, ~20% off yearly):** Smart Messages — `{product_name}`, `{price}`, `{product_url}`, `{variant}`, `{cart_total}`, and a message for non-product pages.

Stack: React Router v7 (Shopify's current app template), Polaris web components, Prisma + Neon Postgres, Admin GraphQL.

## How it works

| Piece | Where |
|---|---|
| Settings model, validation, **plan gating** | `app/lib/settings.js` |
| Metafield read/write (`whatsapp_button/settings`, on the AppInstallation) | `app/lib/settings.server.js` |
| Plan lookup + Managed Pricing link | `app/lib/billing.server.js` |
| Embed-enabled detection (reads `settings_data.json`) | `app/lib/theme.server.js` |
| Settings page (+ onboarding, live preview) | `app/routes/app._index.jsx`, `app/components/*` |
| Help page | `app/routes/app.help.jsx` |
| Webhooks | `app/routes/webhooks.*` (uninstalled, scopes_update, subscriptions_update, compliance) |
| Storefront | `extensions/whatsapp-button/` (block, CSS, Premium-only JS, icon snippet, locales) |

Settings live in **one** app-data metafield, so the storefront reads them in Liquid with zero API calls. The `plan` field is written **only by the server** (from Shopify billing); the Free plan renders a plain link and loads **no JavaScript**.

## Run locally

Prerequisites: Node >= 20.19, a [Partner account](https://partners.shopify.com), a development store.

```bash
npm install
cp .env.example .env     # optional locally; the CLI fills most values
npm run setup            # prisma generate + migrate
npm run dev              # shopify app dev
```

1. Choose your dev store and approve the install (scopes: `read_themes`, `read_locales`).
2. Open the app. Pick a country, type a number, **Save**.
3. In **Chat on WhatsApp** (step 2), click **Open app embeds**, turn on the *WhatsApp Chat Button* embed, and click **Save** in the theme editor.
4. Return to the app (the checklist updates when you switch back to the tab) and click **View my store**.

### Two things deploy separately
- **The app (admin pages, webhooks, billing):** deployed by Netlify when you push to `main`.
- **The storefront button (everything in `extensions/whatsapp-button/`):** served by Shopify, **not** Netlify. After changing those files run `npm run deploy` to release a new app version, otherwise stores keep the old button code.

`npm test` runs the unit tests, including an end-to-end storefront test that renders the real theme block and runs the real script.

### Test checklist
- Free: button appears, link opens `wa.me/<number>?text=...`; no `whatsapp-button.js` request in the Network tab.
- Mobile/desktop: resize across 749px; positions and "Show on" follow the settings.
- Premium: create the plan (below), subscribe on the dev store (billing is free in development), then check a product page, `?variant=`, the home page (fallback message), and a cart with items (`{cart_total}`).
- Languages: add a second language under *Settings > Languages*, publish it, reload the app, and add a translation.
- Downgrade: cancel the subscription; the webhook flips the plan to Free within seconds and the button keeps working.
- Run `npx shopify theme check --path extensions/whatsapp-button`, then Lighthouse on a product page.

## Set up billing (Managed Pricing)

Plans are defined in the Partner Dashboard, not in code:

1. Partner Dashboard > your app > **Distribution** > **Pricing** > choose **Managed pricing**.
2. Add plan **Premium**: **$5 / 30 days**, **7-day free trial**. Add an **annual** option at **$48 / year**. Also add a **Free** plan (billing: Free).
3. Copy your **app handle** (the slug in your App Store URL) into `SHOPIFY_APP_HANDLE`.

The app has no plans page of its own: the **Plans** menu item and the Upgrade button open Shopify's hosted plan picker (`/charges/<handle>/pricing_plans`). `APP_SUBSCRIPTIONS_UPDATE` keeps the metafield's `plan` in sync, and a fresh `activeSubscriptions` check runs on every settings load and save.

## Product orders and storefront analytics

- In the embedded app, save a WhatsApp number, enable **Order on WhatsApp**,
  and choose the fields to include in the prefilled message. Use **Add block
  in theme editor** to place the app block on the product template, then save
  the theme. Repeat for any alternate product templates you use.
- For analytics, enable **Collect storefront analytics** in the app settings
  and keep the **WhatsApp Chat Button** app embed enabled on the live theme.
  The **Analytics** page shows events collected after activation, subject to
  Shopify visitor permissions. The review link is optional and appears with
  the product order block when configured.
- Release the updated Shopify app configuration and theme extension alongside
  the hosted app build. Existing installs may need to approve the new
  `write_app_proxy` permission. Apply the Prisma migration before receiving
  storefront events. Netlify’s build command runs the migration automatically.

## Smart FAQ Chatbot

1. Save your WhatsApp number and enable the **WhatsApp Chat Button** app
   embed in the live theme.
2. Open **FAQs** in step 4, add your store’s questions and answers, and save.
   The toggle starts on for new FAQ settings. With FAQs enabled, the floating
   WhatsApp button opens a support menu. With FAQs off, it opens WhatsApp directly.
3. Enable storefront analytics separately to receive FAQ activity. Use the
   FAQ Analytics tab for counts and Premium question rankings.

Free can save two FAQs, including disabled entries. Premium removes the plan
limit and unlocks page-specific FAQs, advanced styling, branding removal, and
question analytics. A downgrade keeps all saved records and displays the
first two enabled entries. Reorder or disable entries to change that selection.

The migration `20261129010000_smart_faq` creates the `FaqConfiguration`
table and adds an optional FAQ identifier to existing analytics. For a dev
database, verify your Neon branch in `.env` and run `npm.cmd run setup`.
For production, deploy the app through Netlify to apply the migration, then
release the updated Shopify extension with `shopify.cmd app deploy`.

## Deploy on Netlify (free) + Neon

`netlify.toml` is included. The build generates the Prisma client, applies migrations, then builds the app as a Netlify Function.

1. **Netlify site:** create a site from your Git repo (or `netlify deploy`). Build settings come from `netlify.toml`.
2. **Environment variables** (Netlify UI > Project configuration > Environment variables, or `netlify env:set`). Give them the **Builds** *and* **Functions** scopes. Mark secrets as secret. Do **not** put them in `netlify.toml`: functions can't read values from it at runtime.
   - `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET` (secret), `SCOPES=read_themes,read_locales,write_app_proxy`
   - `SHOPIFY_APP_URL=https://<your-site>.netlify.app`
   - `SHOPIFY_APP_HANDLE`, `SUPPORT_EMAIL`
   - `DATABASE_URL` (Neon **pooled**) and `DATABASE_URL_UNPOOLED` (Neon **direct**, needed at build for migrations)
3. **Redeploy** after changing any variable. Values are injected at build time.
4. Put the same URL in `shopify.app.toml` (`application_url`, `redirect_urls`) and run `npm run deploy`.

Free-plan note: Netlify's free plan uses a fixed monthly credit allowance. If it runs out the app stops until it resets, so consider Fly or a paid plan before launching to many merchants.

## Other hosts (Docker / Fly / Render / Railway)

Anywhere that runs Node 20+ over HTTPS works. A `Dockerfile` is included.

1. Use your Neon Postgres database (see below).
2. Set env vars: `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `SHOPIFY_APP_URL`, `SCOPES=read_themes,read_locales,write_app_proxy`, `SHOPIFY_APP_HANDLE`, `SUPPORT_EMAIL`, `DATABASE_URL`, `DATABASE_URL_UNPOOLED`.
3. Start command: `npm run docker-start` (runs `prisma migrate deploy`, then serves).
4. Update `application_url` and `redirect_urls` in `shopify.app.toml` to your production URL, then `npm run deploy` to release the app config + theme extension.

**Fly.io:** `fly launch` (uses the Dockerfile) > `fly secrets set ...` > `fly deploy`. Add `fly postgres create` and attach it.
**Render / Railway:** create a Web Service from the repo (Docker), add a managed Postgres, paste the env vars.

### Database: Neon Postgres

The app uses Postgres on [Neon](https://neon.com) (free plan available). `prisma/schema.prisma` reads two variables:

- `DATABASE_URL`: the **pooled** connection (host contains `-pooler`), used by the running app.
- `DATABASE_URL_UNPOOLED`: the **direct** connection, used by `prisma migrate`.

`npx neon@latest deploy` writes both into `.env` (git-ignored). On your host, set the same two variables. `npm run setup` (run by `docker-start`) applies migrations.

## App Store submission checklist

- [ ] Real app name, icon (1200x1200), description, screenshots (admin settings, preview, storefront), and a short demo video.
- [ ] Managed Pricing plans created (Free and Premium) with display names and features filled in.
- [ ] Production URL set; `npm run deploy` done; app is **public** distribution.
- [ ] Privacy policy URL and support email/URL listed; `SUPPORT_EMAIL` set.
- [ ] Mandatory webhooks respond 200 (`customers/data_request`, `customers/redact`, `shop/redact`) and reject bad HMACs with 401. Test with `shopify app webhook trigger`.
- [ ] Install -> uninstall -> reinstall works; billing cancel/upgrade flip the plan.
- [ ] Only the scopes `read_themes` and `read_locales` are requested; explain them in the listing notes (embed detection, store languages).
- [ ] Theme extension has no console errors on Dawn and one other OS 2.0 theme; Lighthouse performance impact is negligible.
- [ ] Test instructions for reviewers: dev store login, how to enable the embed, how to start the Premium trial.
- [ ] Accessibility: the button has an `aria-label`, a visible focus ring, and honors reduced motion.

## Known limitations
- The brand-green icon (`#25D366`) with a white glyph is below 3:1 contrast; the White, Outline and Dark styles pass.
- Flags in the admin load from flagcdn.com. Bundle them locally if you want zero third-party requests.
"# SC-Whatsapp-Button" 
