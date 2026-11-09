/**
 * Desktop | Mobile switch. Two separate buttons side by side: the selected one
 * is filled (primary), the other is outlined. Used for both the position
 * settings and the live preview, which share one `device` state.
 *
 * Note: don't wrap these in <s-button-group> with slot="secondary-actions":
 * that slot is for page headers and collapses the group to a single button.
 */
const OPTIONS = [
  { value: "desktop", label: "Desktop" },
  { value: "mobile", label: "Mobile" },
];

export function DeviceToggle({ value, onChange }) {
  return (
    <s-stack direction="inline" gap="small-200" role="group" aria-label="Device">
      {OPTIONS.map((o) => (
        <s-button
          key={o.value}
          variant={value === o.value ? "primary" : "secondary"}
          aria-pressed={value === o.value ? "true" : "false"}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </s-button>
      ))}
    </s-stack>
  );
}
