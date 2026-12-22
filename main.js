// Three small jobs. The page reads fine without any of them.

// 0. Theme toggle. No choice saved = follow the system setting.
const themeBtn = document.getElementById("theme");
if (themeBtn) {
  const root = document.documentElement;
  const systemDark = matchMedia("(prefers-color-scheme: dark)");
  // The mono look is dark by default; the editorial look follows the system.
  const isDark = () =>
    root.dataset.theme ? root.dataset.theme === "dark" : root.dataset.look === "mono" || systemDark.matches;
  const sync = () => themeBtn.setAttribute("aria-pressed", String(isDark()));
  themeBtn.addEventListener("click", () => {
    const next = isDark() ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
    sync();
  });
  systemDark.addEventListener("change", sync);
  themeBtn.addEventListener("look-change", sync); // mono defaults to dark
  sync();
}

// 0b. Look toggle: mono (default) or editorial (serif). Saved like the theme.
const lookBtn = document.getElementById("look");
if (lookBtn) {
  const root = document.documentElement;
  const sync = () => lookBtn.setAttribute("aria-pressed", String(root.dataset.look === "mono"));
  lookBtn.addEventListener("click", () => {
    const next = root.dataset.look === "mono" ? "editorial" : "mono";
    if (next === "mono") root.dataset.look = "mono";
    else delete root.dataset.look;
    try { localStorage.setItem("look", next); } catch {}
    // Drop ?look= so a reload keeps the visitor's choice.
    const url = new URL(location.href);
    if (url.searchParams.has("look")) { url.searchParams.delete("look"); history.replaceState(null, "", url); }
    sync();
    themeBtn?.dispatchEvent(new Event("look-change"));
  });
  sync();
}

// 1. Local time on the cover, in the owner's timezone (not the visitor's).
const clock = document.getElementById("clock");
if (clock) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: clock.dataset.tz,
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
  const tick = () => {
    const parts = Object.fromEntries(fmt.formatToParts(new Date()).map((p) => [p.type, p.value]));
    clock.textContent = `${parts.hour}:${parts.minute} (${parts.timeZoneName})`;
  };
  tick();
  setInterval(tick, 30_000);
}

// 2. Rail: mark the chapter currently in view.
const links = new Map(
  [...document.querySelectorAll("[data-spy]")].map((a) => [a.dataset.spy, a])
);
const spy = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      links.forEach((a, id) =>
        a.setAttribute("aria-current", String(id === entry.target.id))
      );
    }
  },
  // A thin band across the middle of the viewport decides which chapter is "current".
  { rootMargin: "-45% 0px -50% 0px" }
);
links.forEach((_, id) => {
  const section = document.getElementById(id);
  if (section) spy.observe(section);
});

// 3. Contact form dialog.
const dialog = document.getElementById("contact-form");
// Every "Write to me" button (cover and contact chapter) opens the same dialog.
const openers = [...document.querySelectorAll("[data-open-form]")];
if (dialog && openers.length && typeof dialog.showModal === "function") {
  const form = dialog.querySelector("form");
  const status = dialog.querySelector(".form__status");
  const send = dialog.querySelector(".form__send");

  openers.forEach((opener) => opener.addEventListener("click", () => {
    status.textContent = "";
    dialog.showModal();
  }));
  dialog.querySelector(".form__close").addEventListener("click", () => dialog.close());
  // Click on the backdrop closes it.
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fields = [...form.querySelectorAll("input, textarea")];
    fields.forEach((f) => f.setAttribute("aria-invalid", String(!f.checkValidity())));
    const bad = fields.find((f) => !f.checkValidity());
    if (bad) {
      status.textContent = bad.name === "email" ? "Enter a valid email address." : "Fill in every field.";
      bad.focus();
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    const endpoint = form.dataset.endpoint;

    if (!endpoint) {
      // No form service configured: hand the message to the visitor's email app.
      const subject = `Portfolio enquiry from ${data.name}`;
      const body = `${data.message}\n\n${data.name}\n${data.email}`;
      location.href = `mailto:${form.dataset.to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      status.textContent = "Your email app should open with the message ready to send.";
      return;
    }

    send.disabled = true;
    status.textContent = "Sending…";
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error(String(res.status));
      form.reset();
      status.textContent = "Sent. I’ll reply by email.";
    } catch {
      status.textContent = "That didn’t send. Use the Email link instead.";
    } finally {
      send.disabled = false;
    }
  });
} else {
  openers.forEach((opener) => { opener.hidden = true; }); // very old browsers: the email links still work
}
