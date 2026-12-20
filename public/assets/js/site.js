(() => {
  const header = document.querySelector(".site-header");
  const toggle = document.querySelector(".nav-toggle");

  const setOpen = (open) => {
    header?.classList.toggle("is-open", open);
    toggle?.setAttribute("aria-expanded", String(open));
  };

  toggle?.addEventListener("click", () => setOpen(!header.classList.contains("is-open")));
  header?.querySelectorAll(".nav a").forEach((link) => link.addEventListener("click", () => setOpen(false)));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });

  const onScroll = () => header?.classList.toggle("scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });

  const revealables = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && revealables.length) {
    document.documentElement.classList.add("js");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    revealables.forEach((el) => io.observe(el));
  }

  const form = document.getElementById("contact-form");
  const formStatus = document.getElementById("form-status");
  const formStarted = Date.now();

  // The old behaviour, and still the fallback: open the visitor's email app with everything filled in.
  const sendByEmail = (data) => {
    const service = data.get("service") || "General";
    const body = [
      `Name: ${data.get("name") || ""}`,
      `Email: ${data.get("email") || ""}`,
      `Need: ${service}`,
      `Stage: ${data.get("stage") || ""}`,
      "",
      data.get("message") || ""
    ].join("\n");

    window.location.href =
      "mailto:info@winvest.llc" +
      "?subject=" +
      encodeURIComponent(`Winvest inquiry: ${service}`) +
      "&body=" +
      encodeURIComponent(body);
  };

  // Campaign tags from the page URL, sent along with the lead (not secret).
  const campaignTags = () => {
    const tags = {};
    try {
      const params = new URLSearchParams(window.location.search);
      ["utm_source", "utm_medium", "utm_campaign"].forEach((key) => {
        const value = params.get(key);
        if (value) tags[key] = value.slice(0, 120);
      });
    } catch (_) {}
    return tags;
  };

  // Tries the CRM first (/api/lead). Anything but a clear "got it" falls back to email, so no lead is lost.
  const sendToCrm = async (data) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") || ""),
          email: String(data.get("email") || ""),
          service: String(data.get("service") || ""),
          stage: String(data.get("stage") || ""),
          message: String(data.get("message") || ""),
          marketingOptIn: data.get("marketing_opt_in") === "yes",
          company_url: String(data.get("company_url") || ""),
          elapsedMs: Date.now() - formStarted,
          utm: campaignTags()
        }),
        signal: controller.signal
      });
      const out = await response.json().catch(() => ({}));
      return response.ok && out.ok === true;
    } catch (_) {
      return false;
    } finally {
      clearTimeout(timer);
    }
  };

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    if (String(data.get("company_url") || "").trim()) return;

    const button = form.querySelector("button[type=submit]");
    if (button) button.disabled = true;
    const sent = await sendToCrm(data);
    if (button) button.disabled = false;

    if (sent && formStatus) {
      form.reset();
      // The note about the email app is only true for the email fallback, so hide it after a real send.
      const emailNote = document.getElementById("form-email-note");
      if (emailNote) emailNote.hidden = true;
      formStatus.textContent = "Thanks, we got it. We will email you back soon.";
      formStatus.hidden = false;
      return;
    }
    sendByEmail(data);
  });
})();
