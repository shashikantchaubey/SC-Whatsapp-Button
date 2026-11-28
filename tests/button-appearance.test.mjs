import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeButtonAppearance, sanitizeButtonSvg } from "../app/lib/button-appearance.js";

test("SVG uploads accept simple geometry and provide a standalone SVG namespace", () => {
  const icon = '<svg viewBox="0 0 24 24"><path fill="#fff" d="M1 1L20 20Z"/></svg>';
  assert.match(sanitizeButtonSvg(icon), /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
  const appearance = sanitizeButtonAppearance({ svg: icon, radius: 0, color: "#ffffff", bubbles: false });
  assert.equal(appearance.radius, 0);
  assert.equal(appearance.bubbles, false);
  assert.equal(appearance.ink, "#172932");
});

test("SVG uploads reject scripts, external references and executable attributes", () => {
  for (const content of [
    "<script>alert(1)</script>",
    '<path onload="alert(1)" d="M1 1"/>',
    '<path fill="url(https://example.org/asset)" d="M1 1"/>',
    '<image href="https://example.org/asset"/>',
    "<foreignObject></foreignObject>",
  ]) assert.equal(sanitizeButtonSvg(`<svg>${content}</svg>`), "");
});
