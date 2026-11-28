import { ICON_STYLE_DEFS, SIZE_PX, WA_GLYPH_PATH } from "../lib/icons";

/**
 * Renders the button exactly like the storefront: icon circle + optional label pill.
 * `size` is a key of SIZE_PX, or pass `px` to force a diameter (icon cards).
 */
export function WhatsAppButtonVisual({ icon, size = "medium", px, label = "", animated = false }) {
  const def = ICON_STYLE_DEFS[icon] ?? ICON_STYLE_DEFS.classic;
  const d = px ?? SIZE_PX[size] ?? SIZE_PX.medium;
  const glyph = icon === "minimal" ? d : Math.round(d * 0.55);
  const shadow = icon === "minimal" ? "none" : "0 4px 12px rgba(0,0,0,.25)";

  return (
    <span
      style={{
        display: "inline-flex",
        position: "relative",
        alignItems: "center",
        gap: 8,
        background: def.bg,
        color: def.fg,
        border: def.border,
        borderRadius: label ? Math.round(d / 2) : def.radius,
        boxShadow: shadow,
        height: d,
        minWidth: d,
        boxSizing: "border-box",
        justifyContent: "center",
        padding: label ? `0 ${Math.round(d / 4)}px 0 ${Math.round(d / 8)}px` : 0,
        fontFamily: "system-ui, sans-serif",
        fontSize: Math.round(d / 4),
        fontWeight: 600,
        lineHeight: 1,
        whiteSpace: "nowrap",
      }}
    >
      {animated && <span className="wa-bubbles" aria-hidden="true" />}
      <svg
        viewBox="0 0 32 32"
        width={glyph}
        height={glyph}
        fill="currentColor"
        aria-hidden="true"
      >
        <path d={WA_GLYPH_PATH} />
      </svg>
      {label ? <span>{label}</span> : null}
    </span>
  );
}
