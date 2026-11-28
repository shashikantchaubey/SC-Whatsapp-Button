import { LIMITS, ORDER_FIELDS, PLAN_PREMIUM, PREMIUM_ORDER_FIELDS } from "../lib/settings";

export function OrderSettings({ form, set, apiKey, shop }) {
  const order = form.order;
  const premium = form.plan === PLAN_PREMIUM;
  const update = (patch) => set({ order: { ...order, ...patch } });
  const blockId = `${encodeURIComponent(apiKey)}/whatsapp-order`;
  return (
    <s-section heading="Order on WhatsApp">
      <s-stack direction="block" gap="base">
        <s-switch label="Enable the product order button" checked={order.enabled}
          onChange={(event) => update({ enabled: event.currentTarget.checked })} />
        <s-paragraph>Save your settings, then add the Order on WhatsApp app block to your product template. Shoppers can open WhatsApp with their selected product details filled in.</s-paragraph>
        <s-button href={`https://${shop}/admin/themes/current/editor?template=product&addAppBlockId=${blockId}&target=newAppsSection`} target="_blank">
          Add block in theme editor
        </s-button>
        <s-paragraph>To place it inside Product information, open that section in the theme editor and look for Order on WhatsApp under Add block → Apps.</s-paragraph>
        <s-text-field label="Order button label" value={order.label} maxLength={LIMITS.label}
          onInput={(event) => update({ label: event.currentTarget.value })} />
        <s-text-area label="Opening message" value={order.message} maxLength={LIMITS.message}
          onInput={(event) => update({ message: event.currentTarget.value })} />
        <fieldset className="wa-order-fields">
          <legend>Include in the WhatsApp message</legend>
          {ORDER_FIELDS.map(([field, label]) => {
            const locked = !premium && PREMIUM_ORDER_FIELDS.includes(field);
            const checked = !locked && order.fields.includes(field);
            const defaultLabel = field === "product_name" ? "Product" : label;
            return (
              <div key={field}>
                <s-checkbox label={locked ? `${label} (Premium)` : label} checked={checked} disabled={locked}
                  onChange={(event) => {
                    const fields = new Set(order.fields);
                    if (event.currentTarget.checked) fields.add(field);
                    else fields.delete(field);
                    update({ fields: ORDER_FIELDS.map(([key]) => key).filter((key) => fields.has(key)) });
                  }} />
                {checked && <s-text-field label={`${label} line label`} placeholder={defaultLabel}
                  maxLength={LIMITS.label} value={order.fieldLabels[field] ?? ""}
                  onInput={(event) => update({ fieldLabels: { ...order.fieldLabels, [field]: event.currentTarget.value } })} />}
              </div>
            );
          })}
        </fieldset>
        <s-box padding="base" background="subdued" borderRadius="base">
          <s-stack direction="block" gap="small">
            <s-heading>Sample WhatsApp message</s-heading>
            <s-text>{order.message}</s-text>
            {ORDER_FIELDS.filter(([field]) => order.fields.includes(field) &&
              (premium || !PREMIUM_ORDER_FIELDS.includes(field))).map(([field, label]) => (
              <s-text key={field}>{order.fieldLabels[field]?.trim() || (field === "product_name" ? "Product" : label)}: {sample[field]}</s-text>
            ))}
          </s-stack>
        </s-box>
        <s-url-field label="Optional storefront review link" value={form.reviewUrl}
          details="Shows a Leave a review link with the product block. Use a complete HTTPS URL."
          onInput={(event) => set({ reviewUrl: event.currentTarget.value })} />
      </s-stack>
    </s-section>
  );
}

const sample = {
  product_name: "Everyday Tote",
  variant: "Olive",
  quantity: "1",
  price: "₹899",
  product_url: "https://example.com/products/everyday-tote",
  sku: "TOTE-OLIVE",
};
