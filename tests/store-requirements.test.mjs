// Guards for Shopify App Store requirements that are easy to break by accident.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const walk = (dir) =>
  fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );
const toml = read("shopify.app.toml");

// Bump when Shopify ships a newer STABLE version (https://shopify.dev/docs/api/usage/versioning).
const STABLE_VERSIONS = ["2026-01", "2026-04", "2026-07", "2026-10"];

test("webhook API version is a stable release, not a release candidate (2027-01 was an RC)", () => {
  const v = toml.match(/^api_version\s*=\s*"([^"]+)"/m)?.[1];
  assert.ok(STABLE_VERSIONS.includes(v), `webhooks api_version ${v} is not a known stable version`);
});
test("only the minimal scopes are requested (3.2 / least privilege)", () => {
  const scopes = toml.match(/^scopes\s*=\s*"([^"]*)"/m)?.[1].split(",").map((s) => s.trim()).sort();
  assert.deepEqual(scopes, ["read_locales", "read_themes", "write_app_proxy"]);
});
test("mandatory privacy webhooks and uninstall are declared", () => {
  for (const t of ["customers/data_request", "customers/redact", "shop/redact", "app/uninstalled", "app_subscriptions/update"]) {
    assert.ok(toml.includes(t), `missing webhook topic ${t}`);
  }
});
test("expiring offline access tokens are on (3.1.2)", () => {
  assert.match(read("app/shopify.server.js"), /expiringOfflineAccessTokens:\s*true/);
});
test("no manual shop-domain entry anywhere in the app (2.3.1)", () => {
  const files = walk("app").filter((f) => /\.(jsx?|tsx?)$/.test(f) && !f.includes("webhooks."));
  for (const f of files) {
    assert.ok(!/name=["']shop["']/.test(read(f)), `${f} has a shop-domain input`);
    assert.ok(!/Shop domain/i.test(read(f)), `${f} asks for a shop domain`);
  }
});
test("no leftover template placeholder text", () => {
  for (const f of walk("app").filter((f) => /\.(jsx?|tsx?)$/.test(f))) {
    assert.ok(!/\[your app\]|short heading about|Generate a product/i.test(read(f)), `${f} contains template text`);
  }
});
test("GraphQL only: no REST Admin API calls (2.2.4) and no ScriptTag", () => {
  for (const f of walk("app").filter((f) => /\.(jsx?|tsx?)$/.test(f))) {
    const src = read(f);
    assert.ok(!/\/admin\/api\/[^"'`\s]*\.json/.test(src), `${f} calls the REST Admin API`);
    assert.ok(!/scriptTag/i.test(src), `${f} uses ScriptTag`);
  }
});
test("the required public pages exist", () => {
  for (const f of ["app/routes/privacy.jsx", "app/routes/webhooks.compliance.jsx", "app/routes/app.help.jsx"]) {
    assert.ok(fs.existsSync(path.join(root, f)), `${f} is missing`);
  }
});
test("theme extension: free plan loads no script; embed handle matches the deep link", () => {
  const block = read("extensions/whatsapp-button/blocks/whatsapp-button.liquid");
  assert.match(block, /if is_premium[\s\S]*whatsapp-button\.js/); // script only inside the premium branch
  assert.match(read("app/lib/theme.server.js"), /EMBED_HANDLE = "whatsapp-button"/);
  assert.ok(fs.existsSync(path.join(root, "extensions/whatsapp-button/blocks/whatsapp-button.liquid")));
});
