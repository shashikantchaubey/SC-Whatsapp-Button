/*
 * WhatsApp chat button — Premium "Smart Messages" runtime.
 * Loaded (deferred) ONLY on Premium stores. Free stores use the plain link
 * rendered by blocks/whatsapp-button.liquid and load no JavaScript at all.
 *
 * On click it: picks the message for the visitor's language, fills
 * {product_name} {price} {product_url} {variant} {cart_total}, tidies the
 * text and opens wa.me. Fails silently: on any error the server-rendered
 * link (variables already stripped) keeps working.
 */
(function () {
  "use strict";

  var btn = document.getElementById("wa-chat-button");
  if (!btn || btn.getAttribute("data-wa-plan") !== "premium") return;

  function readJson(id) {
    var el = document.getElementById(id);
    if (!el) return null;
    try {
      return JSON.parse(el.textContent);
    } catch (e) {
      return null;
    }
  }

  var cfg = readJson("wa-chat-data");
  if (!cfg) return;
  var product = readJson("wa-product-data"); // null outside product pages
  var shop = readJson("wa-shop-data") || {};

  /** Remove leftover spaces / dangling punctuation after variables were dropped. */
  function tidy(text) {
    return text
      .replace(/\(\s*\)/g, "")
      .replace(/\[\s*\]/g, "")
      .replace(/\s+([,.;:!?])/g, "$1")
      .replace(/([,;:])(\s*[,;:])+/g, "$1")
      .replace(/(^|\s)[-–—]\s*(?=$|[,.;:!?])/g, "$1")
      .replace(/\s{2,}/g, " ")
      .replace(/[\s,;:–—-]+$/g, "")
      .replace(/^[\s,;:–—-]+/, "")
      .trim();
  }

  /** Format cents with the store's money format (e.g. "Rs. {{amount}}"). */
  function formatMoney(cents, format) {
    var n = cents / 100;
    function group(value, thousands, decimal, places) {
      var parts = value.toFixed(places).split(".");
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, thousands);
      return parts.join(places ? decimal : "");
    }
    return (format || "{{amount}}").replace(/\{\{\s*(\w+)\s*\}\}/, function (m, name) {
      switch (name) {
        case "amount_no_decimals": return group(n, ",", ".", 0);
        case "amount_with_comma_separator": return group(n, ".", ",", 2);
        case "amount_no_decimals_with_comma_separator": return group(n, ".", ",", 0);
        case "amount_with_apostrophe_separator": return group(n, "'", ".", 2);
        case "amount_no_decimals_with_space_separator": return group(n, " ", ".", 0);
        case "amount_with_space_separator": return group(n, " ", ",", 2);
        default: return group(n, ",", ".", 2);
      }
    });
  }

  function locale() {
    return btn.getAttribute("data-wa-locale") || "";
  }

  function isPrimaryLocale() {
    var loc = locale().toLowerCase();
    var primary = String(cfg.primaryLocale || "en").toLowerCase();
    return !loc || loc === primary;
  }

  /** Message template for this visitor: language first, then product vs other page. */
  function template() {
    var t = (cfg.translations || {})[locale()];
    var translated = !isPrimaryLocale() && t && t.message ? t.message : "";
    if (translated) return translated;
    // Non-product pages: the dedicated fallback (primary language only).
    if (!product && cfg.fallbackMessage && isPrimaryLocale()) return cfg.fallbackMessage;
    return cfg.message || "";
  }

  /** Currently selected variant: ?variant= first, then the product form, then the default. */
  function currentVariant() {
    if (!product) return null;
    var id = null;
    try {
      id = new URLSearchParams(window.location.search).get("variant");
    } catch (e) { /* ignore */ }
    if (!id) {
      var input = document.querySelector('form[action*="/cart/add"] [name="id"]');
      if (input && input.value) id = input.value;
    }
    if (!id) id = product.selected;
    var list = product.variants || [];
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(id)) return list[i];
    }
    return list[0] || null;
  }

  function productValues() {
    var v = currentVariant();
    var vals = { product_name: "", price: "", product_url: "", variant: "", cart_total: "" };
    if (!product) return vals;
    vals.product_name = product.title || "";
    vals.price = v ? v.price : "";
    vals.product_url = product.url + (v && product.variants.length > 1 ? "?variant=" + v.id : "");
    // Single-variant products are titled "Default Title"; not useful to shoppers.
    vals.variant = v && v.title !== "Default Title" ? v.title : "";
    return vals;
  }

  function fetchCartTotal() {
    return fetch("/cart.js", { headers: { Accept: "application/json" }, credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (cart) {
        if (!cart || !cart.item_count) return ""; // empty cart: drop the variable
        if (cart.currency && shop.currency && cart.currency !== shop.currency) {
          // Shopper sees a different currency (Markets): format that one.
          return new Intl.NumberFormat(document.documentElement.lang || undefined, {
            style: "currency",
            currency: cart.currency
          }).format(cart.total_price / 100);
        }
        return formatMoney(cart.total_price, shop.moneyFormat);
      })
      .catch(function () { return ""; });
  }

  function fill(text, vals) {
    return tidy(
      text.replace(/\{([a-z_]+)\}/g, function (m, name) {
        return Object.prototype.hasOwnProperty.call(vals, name) ? vals[name] : "";
      })
    );
  }

  function waUrl(message) {
    var url = "https://wa.me/" + btn.getAttribute("data-wa-number");
    return message ? url + "?text=" + encodeURIComponent(message) : url;
  }

  btn.addEventListener("click", function (event) {
    try {
      var text = template();
      var vals = productValues();
      event.preventDefault();

      if (text.indexOf("{cart_total}") === -1) {
        window.open(waUrl(fill(text, vals)), "_blank", "noopener");
        return;
      }
      // The cart needs a network call. Open the tab synchronously (so popup
      // blockers allow it), then point it at WhatsApp once the total is known.
      var tab = window.open("about:blank", "_blank");
      fetchCartTotal().then(function (total) {
        vals.cart_total = total;
        var url = waUrl(fill(text, vals));
        if (tab) {
          tab.opener = null;
          tab.location.href = url;
        } else {
          window.location.href = url;
        }
      });
    } catch (e) {
      /* fall through: href was already rendered by Liquid */
    }
  });
})();
