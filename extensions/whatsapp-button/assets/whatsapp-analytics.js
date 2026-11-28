(() => {
  if (window.Shopify?.designMode || !crypto.randomUUID) return;
  const endpoint = "/apps/wa-button-events";
  const storageKey = "sc-wa-analytics";
  let visitor;
  let trackedVisit = false;

  function getVisitor() {
    if (visitor) return visitor;
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey));
      if (stored?.id && Date.now() < stored.expires) return (visitor = stored.id);
      visitor = crypto.randomUUID();
      localStorage.setItem(storageKey, JSON.stringify({
        id: visitor, expires: Date.now() + 30 * 24 * 60 * 60 * 1000,
      }));
    } catch {
      visitor ??= crypto.randomUUID();
    }
    return visitor;
  }

  function track(event, faqId) {
    const privacy = window.Shopify?.customerPrivacy;
    if (!privacy?.analyticsProcessingAllowed()) return;
    const campaign = new URLSearchParams(location.search);
    const tags = {};
    if (privacy.marketingAllowed?.()) {
      try {
        const current = {};
        for (const tag of ["source", "medium", "campaign"]) {
          const value = campaign.get(`utm_${tag}`);
          if (value) current[tag] = value.slice(0, 80);
        }
        if (Object.keys(current).length) sessionStorage.setItem(`${storageKey}-utm`, JSON.stringify(current));
        Object.assign(tags, JSON.parse(sessionStorage.getItem(`${storageKey}-utm`)), current);
      } catch {
        // Tracking is independent of storage availability.
      }
    }
    const body = JSON.stringify({
      ...tags, event, faqId, id: crypto.randomUUID(), visitor: getVisitor(),
      device: matchMedia("(max-width: 749px)").matches ? "mobile" : "desktop",
    });
    // Keep the request alive while shoppers switch to WhatsApp.
    fetch(endpoint, { method: "POST", body, keepalive: true }).catch(() => {});
  }

  function consentChanged() {
    const privacy = window.Shopify?.customerPrivacy;
    if (!privacy?.analyticsProcessingAllowed()) {
      visitor = undefined;
      trackedVisit = false;
      try {
        localStorage.removeItem(storageKey);
        sessionStorage.removeItem(`${storageKey}-utm`);
      } catch {
        // Storage may be blocked by the browser.
      }
      return;
    }
    if (!privacy.marketingAllowed?.()) {
      try {
        sessionStorage.removeItem(`${storageKey}-utm`);
      } catch {
        // Storage may be blocked by the browser.
      }
    }
    if (!trackedVisit) {
      trackedVisit = true;
      track("visit");
    }
  }

  document.addEventListener("visitorConsentCollected", consentChanged);
  document.addEventListener("wa:faq-event", ({ detail }) => {
    if (["widget_open", "faq_select", "faq_whatsapp"].includes(detail?.event)) track(detail.event, detail.faqId);
  });
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("[data-wa-event]");
    if (link) track(link.dataset.waEvent);
  }, true);
  if (window.Shopify?.customerPrivacy) consentChanged();
  else window.Shopify?.loadFeatures?.([{ name: "consent-tracking-api", version: "1.0" }], (error) => {
    if (!error) consentChanged();
  });
})();
