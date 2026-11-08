import { useMemo, useState } from "react";
import { COUNTRIES, flagUrl } from "../lib/countries";

/**
 * Searchable country-code dropdown with flags, built on s-popover.
 * `value` is the ISO code of the selected country; onChange gets the country.
 */
export function CountryPicker({ id = "country-popover", value, onChange }) {
  const [query, setQuery] = useState("");
  const selected = COUNTRIES.find((c) => c.iso === value);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\+/, "");
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.dial.startsWith(q),
    );
  }, [query]);

  return (
    <>
      <s-button commandFor={id} accessibilityLabel="Choose country code">
        {selected ? (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <img src={flagUrl(selected.iso)} width={20} height={15} alt="" />
            +{selected.dial}
          </span>
        ) : (
          "Country"
        )}
      </s-button>

      <s-popover id={id} minInlineSize="280px">
        <s-box padding="small">
          <s-search-field
            label="Search countries"
            labelAccessibilityVisibility="exclusive"
            placeholder="Search country or code"
            value={query}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </s-box>
        <s-scroll-box maxBlockSize="260px">
          {results.length === 0 && (
            <s-box padding="base">
              <s-text color="subdued">No countries found</s-text>
            </s-box>
          )}
          {results.map((c) => (
            <s-clickable
              key={c.iso}
              commandFor={id}
              command="--hide"
              paddingInline="base"
              paddingBlock="small-100"
              background={c.iso === value ? "subdued" : "transparent"}
              onClick={() => {
                onChange(c);
                setQuery("");
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <img src={flagUrl(c.iso)} width={20} height={15} alt="" />
                <span style={{ flex: 1 }}>{c.name}</span>
                <span style={{ opacity: 0.7 }}>+{c.dial}</span>
              </span>
            </s-clickable>
          ))}
        </s-scroll-box>
      </s-popover>
    </>
  );
}
