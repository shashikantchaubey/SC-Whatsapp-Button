/**
 * Visual definitions for the button. The admin preview renders from these;
 * the theme extension (blocks/whatsapp-button.liquid + css) mirrors the same
 * values, so keep them in sync.
 */

// WhatsApp glyph, 32x32 viewBox.
export const WA_GLYPH_PATH =
  "M16.04 3C8.84 3 3 8.83 3 16.02c0 2.3.6 4.55 1.75 6.52L3 29l6.65-1.74a13 13 0 0 0 6.39 1.63h.01C23.24 28.89 29 23.06 29 15.87 29 8.7 23.24 3 16.04 3Zm0 23.7h-.01a10.8 10.8 0 0 1-5.5-1.5l-.4-.23-3.95 1.03 1.06-3.85-.26-.4a10.7 10.7 0 0 1-1.65-5.73c0-5.92 4.83-10.74 10.76-10.74 5.78 0 10.7 4.7 10.7 10.5 0 5.93-4.84 10.92-10.75 10.92Zm5.9-8.04c-.32-.16-1.9-.94-2.2-1.05-.3-.1-.51-.16-.73.17-.22.32-.84 1.04-1.03 1.26-.19.21-.38.24-.7.08-.33-.16-1.37-.5-2.6-1.6-.96-.85-1.6-1.9-1.8-2.22-.18-.32-.02-.5.14-.66.15-.14.33-.37.49-.56.16-.19.21-.32.32-.54.1-.21.05-.4-.03-.56-.08-.16-.73-1.76-1-2.4-.26-.63-.53-.54-.73-.55h-.62c-.21 0-.56.08-.86.4-.3.32-1.13 1.1-1.13 2.7s1.16 3.13 1.32 3.35c.16.21 2.28 3.48 5.53 4.88.77.33 1.38.53 1.85.68.78.25 1.49.21 2.05.13.62-.1 1.9-.78 2.17-1.53.27-.75.27-1.4.19-1.53-.08-.13-.3-.21-.62-.37Z";

export const WA_GREEN = "#25D366";
const DARK_GREEN = "#128C7E";

// background / glyph color / border / radius
export const ICON_STYLE_DEFS = {
  classic: { name: "Classic", bg: WA_GREEN, fg: "#fff", border: "none", radius: "50%" },
  rounded: { name: "Rounded square", bg: WA_GREEN, fg: "#fff", border: "none", radius: "16px" },
  outline: { name: "Outline", bg: "#fff", fg: WA_GREEN, border: `2px solid ${WA_GREEN}`, radius: "50%" },
  white: { name: "White", bg: "#fff", fg: DARK_GREEN, border: "1px solid #e1e3e5", radius: "50%" },
  dark: { name: "Dark", bg: "#1f2933", fg: "#fff", border: "none", radius: "50%" },
  minimal: { name: "Glyph only", bg: "transparent", fg: WA_GREEN, border: "none", radius: "0" },
};

// Button diameter (px). The glyph is 50% of it, or 100% for "minimal".
export const SIZE_PX = { small: 48, medium: 56, large: 64 };

/** Mobile breakpoint, matching Dawn. */
export const MOBILE_MAX_PX = 749;

/** Resolve where the button sits for a device: { side: 'left'|'right', bottom, offset }. */
export function resolvePosition(devicePos) {
  const side = devicePos.preset === "bottom-left" ? "left" : "right";
  // Without custom position the default 20px offsets apply.
  const bottom = devicePos.custom ? devicePos.bottom : 20;
  const offset = devicePos.custom ? devicePos.side : 20;
  return { side, bottom, offset };
}
