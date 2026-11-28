(() => {
  function orderUrl(data, variant, id, quantity) {
    const productUrl = new URL(data.product);
    if (id) productUrl.searchParams.set("variant", id);
    const values = {
      product_name: [data.labelProductName, data.title],
      variant: [data.labelVariant, data.defaultVariant === "true" ? "" : variant?.title],
      quantity: [data.labelQuantity, quantity],
      price: [data.labelPrice, variant?.price],
      product_url: [data.labelProductUrl, productUrl.href],
      sku: [data.labelSku, variant?.sku],
    };
    const details = data.fields.split(",").flatMap((field) => {
      const pair = values[field];
      return pair?.[1] ? [pair.join(": ")] : [];
    });
    const message = [data.message.trim(), ...details].filter(Boolean).join("\n");
    return `https://wa.me/${data.number}?text=${encodeURIComponent(message)}`;
  }

  function findProductForm(link) {
    const section = link.closest(".shopify-section");
    const forms = [...document.querySelectorAll('form[action*="/cart/add"]')]
      .filter((form) => form.elements.namedItem("id") && !form.id.startsWith("product-form-installment"));
    const productPath = new URL(link.dataset.product).pathname;
    const handle = productPath.split("/").pop();
    const productForms = forms.filter((form) => {
      const url = form.closest("[data-url]")?.dataset.url;
      if (!url) return false;
      const path = new URL(url, location.origin).pathname;
      return path === productPath || path.endsWith(`/products/${handle}`);
    });
    return productForms.find((form) => section?.contains(form)) ??
      productForms[0] ?? forms.find((form) => section?.contains(form)) ??
      (forms.length === 1 ? forms[0] : null);
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("[data-wa-order-link]");
    if (!link) return;
    const data = link.dataset;
    const form = findProductForm(link);
    const formVariant = form?.elements.namedItem("id")?.value;
    const urlVariant = new URLSearchParams(location.search).get("variant");
    const id = [formVariant, urlVariant, data.selected].find((value) => /^\d+$/.test(value ?? ""));
    const quantityInput = Number(form?.elements.namedItem("quantity")?.value);
    const quantity = Number.isSafeInteger(quantityInput) && quantityInput > 0 ? quantityInput : 1;
    const variants = link.closest("[data-wa-order]").querySelector("template").content;
    const variant = id ? variants.querySelector(`[data-id="${id}"]`)?.dataset : null;
    link.href = orderUrl(data, variant, id, quantity);
    if (variant || !id || !data.section || !/variant|price|sku/.test(data.fields)) return;
    // Liquid exposes only a limited set of variants on high-variant products.
    // Request the same section with the exact selection to resolve its price.
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const tab = window.open("about:blank", "_blank");
    if (!tab) return;
    tab.opener = null;
    event.preventDefault();
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set("variant", id);
    url.searchParams.set("section_id", data.section);
    fetch(url, { signal: AbortSignal.timeout(2500) })
      .then((response) => response.ok ? response.text() : "")
      .then((html) => {
        const page = new DOMParser().parseFromString(html, "text/html");
        const selected = page.querySelector("template[data-wa-order-variants]")?.content.querySelector(`[data-id="${id}"]`);
        tab.location.replace(orderUrl(data, selected?.dataset, id, quantity));
      })
      .catch(() => tab.location.replace(orderUrl(data, null, id, quantity)));
  });
})();
