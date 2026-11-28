import { useRef } from "react";
import { LIMITS } from "../lib/settings";
import { VARIABLE_META, autoAddsProduct, insertAt, renderExample } from "../lib/messages";

/**
 * Message textarea with clickable variable chips above it (Premium) and an
 * example of the resulting message below. When `locked` (free plan) the chips
 * are shown disabled so merchants can see what they would unlock.
 */
export function SmartMessageField({
  label,
  value,
  onChange,
  locked,
  placeholder,
  showExample = true,
}) {
  const ref = useRef(null);
  const cursor = useRef(null);

  // Remember the caret when the field loses focus (clicking a chip blurs it).
  const rememberCursor = () => {
    const pos = ref.current?.selectionStart;
    cursor.current = typeof pos === "number" ? pos : null;
  };

  const insert = (name) => {
    const { text, cursor: next } = insertAt(value, `{${name}}`, cursor.current);
    cursor.current = next;
    onChange(text.slice(0, LIMITS.message));
    // Restore focus + caret after React re-renders the new value.
    requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      el.focus();
      if (typeof el.setSelectionRange === "function") el.setSelectionRange(next, next);
    });
  };

  return (
    <s-stack direction="block" gap="small">
      <s-stack direction="inline" gap="small-200" alignItems="center" wrap>
        {locked && <s-icon type="lock" />}
        <s-text type="strong">Insert:</s-text>
        {Object.entries(VARIABLE_META).map(([name, meta]) => (
          <s-clickable-chip
            key={name}
            disabled={locked}
            accessibilityLabel={`Insert ${meta.label}`}
            onClick={() => insert(name)}
          >
            {meta.label}
          </s-clickable-chip>
        ))}
      </s-stack>

      <s-text-area
        ref={ref}
        label={label}
        rows={3}
        maxLength={LIMITS.message}
        placeholder={placeholder}
        value={value}
        onInput={(e) => onChange(e.currentTarget.value)}
        onBlur={rememberCursor}
      />

      {showExample && !locked && (
        <s-box padding="small" background="subdued" borderRadius="base">
          <s-stack direction="block" gap="small-200">
            <s-text color="subdued">Example on a product page:</s-text>
            {renderExample(value)
              .split("\n")
              .map((line, i) => (
                <s-text key={i}>{line || " "}</s-text>
              ))}
            {autoAddsProduct(value) && (
              <s-text color="subdued">
                Product details are added automatically. Insert variables above
                to place them yourself.
              </s-text>
            )}
          </s-stack>
        </s-box>
      )}
    </s-stack>
  );
}
