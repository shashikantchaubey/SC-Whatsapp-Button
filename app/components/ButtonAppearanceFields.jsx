import { useState } from "react";
import { sanitizeButtonSvg, SVG_ICON_LIMIT } from "../lib/button-appearance";

export function ButtonAppearanceFields({ value, onChange, defaultColor = "#25d366" }) {
  const [error, setError] = useState("");
  return (
    <s-stack direction="block" gap="small">
      <label className="wa-faq-color">Button color
        <input type="color" value={value.color || defaultColor}
          onChange={(event) => onChange({ color: event.target.value })} />
      </label>
      {value.color && <s-button onClick={() => onChange({ color: "" })}>Reset button color</s-button>}
      <s-number-field label="Button border radius (px)" min={0} max={48} placeholder="Style default"
        value={value.radius == null ? "" : String(value.radius)}
        onInput={(event) => onChange({ radius: event.currentTarget.value === "" ? null : Number(event.currentTarget.value) })} />
      <label>Upload SVG icon <input type="file" accept=".svg,image/svg+xml" onChange={async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        const svg = file.size <= SVG_ICON_LIMIT ? sanitizeButtonSvg(await file.text().catch(() => "")) : "";
        setError(svg ? "" : "Use a simple SVG icon under 12 KB with paths or basic shapes.");
        if (svg) onChange({ svg });
      }} /></label>
      {error && <s-banner tone="critical">{error}</s-banner>}
      {value.svg && <s-button onClick={() => onChange({ svg: "" })}>Remove custom icon</s-button>}
      <s-switch label="Show bubble animation" checked={value.bubbles}
        onChange={(event) => onChange({ bubbles: event.currentTarget.checked })} />
    </s-stack>
  );
}
