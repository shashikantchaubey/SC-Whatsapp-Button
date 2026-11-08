import { useEffect, useRef, useState } from "react";
import { MOBILE_MAX_PX, resolvePosition } from "../lib/icons";
import { WhatsAppButtonVisual } from "./WhatsAppButtonVisual";

// Real-size "stage" dimensions; scaled down to fit the card so pixel offsets
// in settings are shown 1:1 with what shoppers see.
const STAGES = {
  desktop: { w: 1200, h: 760 },
  mobile: { w: 390, h: 760 },
};

/** Grey placeholder bars that suggest a store page. */
function MockStore({ device }) {
  const bar = (w, h, extra = {}) => (
    <div style={{ width: w, height: h, background: "#e3e5e7", borderRadius: 6, ...extra }} />
  );
  const mobile = device === "mobile";
  return (
    <div style={{ padding: mobile ? 16 : 40, display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        {bar(mobile ? 90 : 140, 22)}
        {bar(mobile ? 60 : 300, 14)}
      </div>
      {bar("100%", mobile ? 150 : 260, { background: "#d5d9dd" })}
      <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr 1fr" : "repeat(4, 1fr)", gap: 16 }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {bar("100%", mobile ? 100 : 160)}
            {bar("70%", 12)}
            {bar("40%", 12)}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Live preview. `settings` is the unsaved form state, so it updates instantly.
 * Honors the Show on Desktop/Mobile toggles and per-device positions.
 */
export function WhatsAppPreview({ settings, device, onDeviceChange }) {
  const wrapRef = useRef(null);
  const [scale, setScale] = useState(0.4);
  const stage = STAGES[device];

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const update = () => setScale(Math.min(1, el.clientWidth / stage.w));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [stage.w]);

  const visible =
    settings.enabled && (device === "desktop" ? settings.showDesktop : settings.showMobile);
  const pos = resolvePosition(settings.position[device]);

  return (
    <s-stack direction="block" gap="base">
      <s-button-group>
        <s-button
          slot="secondary-actions"
          variant={device === "desktop" ? "primary" : "secondary"}
          onClick={() => onDeviceChange("desktop")}
        >
          Desktop
        </s-button>
        <s-button
          slot="secondary-actions"
          variant={device === "mobile" ? "primary" : "secondary"}
          onClick={() => onDeviceChange("mobile")}
        >
          Mobile
        </s-button>
      </s-button-group>

      <div
        ref={wrapRef}
        style={{
          width: "100%",
          maxWidth: device === "mobile" ? 260 : "100%",
          margin: "0 auto",
          height: stage.h * scale,
          overflow: "hidden",
          borderRadius: 12,
          border: "1px solid #c9cccf",
          background: "#fff",
        }}
        aria-label={`${device} preview of your store`}
      >
        <div
          style={{
            width: stage.w,
            height: stage.h,
            position: "relative",
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          <MockStore device={device} />
          {visible && (
            <div
              style={{
                position: "absolute",
                bottom: pos.bottom,
                [pos.side]: pos.offset,
              }}
            >
              <WhatsAppButtonVisual
                icon={settings.icon}
                size={settings.size}
                label={settings.label}
              />
            </div>
          )}
        </div>
      </div>

      {!visible && (
        <s-text color="subdued">
          {settings.enabled
            ? `The button is hidden on ${device} (see "Show on").`
            : "The button is turned off."}
        </s-text>
      )}
      <s-text color="subdued">
        {device === "mobile" ? `Screens up to ${MOBILE_MAX_PX}px wide.` : "Wider screens."}
      </s-text>
    </s-stack>
  );
}
