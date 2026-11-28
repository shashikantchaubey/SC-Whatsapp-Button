/*
 * WhatsApp chat button — Premium "Smart Messages" runtime.
 * Loaded (deferred) ONLY on Premium stores. Free stores use the plain link
 * rendered by blocks/whatsapp-button.liquid and load no JavaScript at all.
 *
 * On click it: picks the message for the visitor's language, fills
 * {product_name} {price} {product_url} {variant} {cart_total}, tidies the
 * text and opens wa.me. On product pages, if the message uses no product
 * variables, the product name, variant, price and link are added below it. Fails silently: on any error the server-rendered
 * link (variables already stripped) keeps working.
 *
 * Product data comes from the Liquid block (#wa-product-data). If a theme does
 * not expose `product` to app embeds, it falls back to Shopify's standard
 * /products/<handle>.js endpoint, so it works on every theme.
 *
 * Debug: add ?wa_debug=1 to any storefront URL to show what the script sees.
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
  var shop = readJson("wa-shop-data") || {};
  var product = readJson("wa-product-data"); // null if the theme hides it from embeds
  var productSource = product ? "liquid" : "none";
  var productPending = null; // Promise while /products/<handle>.js is loading
  var debugOn = /[?&]wa_debug=1(&|$)/.test(window.location.search);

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

  // ---- Product data fallback: Shopify's Ajax product endpoint --------------
  function priceToCents(price) {
    var n = typeof price === "number" ? price : parseFloat(price);
    if (isNaN(n)) return 0;
    return n % 1 === 0 ? n : Math.round(n * 100); // integers are already cents
  }

  function productFromAjax(p) {
    var variants = (p.variants || []).map(function (v) {
      return { id: v.id, title: v.title, price: formatMoney(priceToCents(v.price), shop.moneyFormat) };
    });
    var selected = null;
    for (var i = 0; i < (p.variants || []).length; i++) {
      if (p.variants[i].available) { selected = p.variants[i].id; break; }
    }
    if (selected === null && variants[0]) selected = variants[0].id;
    return {
      title: p.title,
      url: window.location.origin + "/products/" + p.handle,
      selected: selected,
      variants: variants
    };
  }

  if (!product) {
    var m = window.location.pathname.match(/^(.*\/products\/[^\/?#]+)/);
    if (m) {
      productPending = fetch(m[1] + ".js", { headers: { Accept: "application/json" }, credentials: "same-origin" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (p) {
          if (p && p.title) {
            product = productFromAjax(p);
            productSource = "ajax";
          }
          productPending = null;
          return product;
        })
        .catch(function () { productPending = null; return null; });
    }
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

  var PRODUCT_VARS = /\{(product_name|price|product_url|variant)\}/;

  /**
   * Product details added automatically on product pages when the merchant's
   * message has no product variables, so shoppers always say what they're
   * looking at. Keep in sync with productSummary() in app/lib/messages.js.
   */
  function productSummary(vals) {
    if (!vals.product_name) return "";
    var lines = [vals.product_name + (vals.variant ? " (" + vals.variant + ")" : "")];
    if (vals.price) lines.push(vals.price);
    if (vals.product_url) lines.push(vals.product_url);
    return lines.join("\n");
  }

  function fill(text, vals) {
    var message = tidy(
      text.replace(/\{([a-z_]+)\}/g, function (m, name) {
        return Object.prototype.hasOwnProperty.call(vals, name) ? vals[name] : "";
      })
    );
    if (!PRODUCT_VARS.test(text)) {
      var summary = productSummary(vals);
      if (summary) message = message ? message + "\n\n" + summary : summary;
    }
    return message;
  }

  function waUrl(message) {
    var url = "https://wa.me/" + btn.getAttribute("data-wa-number");
    return message ? url + "?text=" + encodeURIComponent(message) : url;
  }

  // ---- Debug panel (?wa_debug=1) -------------------------------------------
  function debug(extra) {
    if (!debugOn) return;
    var v = currentVariant();
    var lines = [
      "WhatsApp button debug",
      "plan: " + btn.getAttribute("data-wa-plan"),
      "locale: " + (locale() || "(none)") + " | primary: " + (cfg.primaryLocale || "en"),
      "page: " + window.location.pathname,
      "product data: " + productSource + (productPending ? " (loading)" : ""),
      "product: " + (product ? product.title : "(none: treated as a non-product page)"),
      "variant: " + (v ? v.title + " / " + v.price : "(none)"),
      "message template: " + template()
    ].concat(extra || []);
    var box = document.getElementById("wa-debug");
    if (!box) {
      box = document.createElement("pre");
      box.id = "wa-debug";
      box.style.cssText =
        "position:fixed;left:8px;bottom:8px;max-width:90vw;margin:0;padding:10px 12px;background:#111;color:#9f9;" +
        "font:12px/1.4 monospace;white-space:pre-wrap;z-index:2147483647;border-radius:6px;opacity:.95";
      document.body.appendChild(box);
    }
    box.textContent = lines.join("\n");
  }

  // ---- Click ---------------------------------------------------------------
  function finish(tab) {
    var text = template();
    var vals = productValues();
    var needsCart = text.indexOf("{cart_total}") !== -1;
    return (needsCart ? fetchCartTotal() : Promise.resolve("")).then(function (total) {
      vals.cart_total = total;
      var message = fill(text, vals);
      var url = waUrl(message);
      debug(["message sent: " + message]);
      if (tab) {
        try { tab.opener = null; } catch (e) { /* ignore */ }
        tab.location.href = url;
      } else {
        window.location.href = url;
      }
    });
  }

  btn.addEventListener("click", function (event) {
    try {
      event.preventDefault();
      var needsAsync = !!productPending || template().indexOf("{cart_total}") !== -1;
      if (!needsAsync) {
        var vals = productValues();
        var message = fill(template(), vals);
        debug(["message sent: " + message]);
        window.open(waUrl(message), "_blank", "noopener");
        return;
      }
      // Product or cart data still loading. Open the tab synchronously (so popup
      // blockers allow it), then point it at WhatsApp once the data is ready.
      var tab = window.open("about:blank", "_blank");
      Promise.resolve(productPending).then(function () { return finish(tab); });
    } catch (e) {
      /* fall through: href was already rendered by Liquid */
    }
  });

  debug();
  if (productPending) productPending.then(function () { debug(); });
})();
