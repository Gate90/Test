"use strict";
/* AloChef onboarding preview. No network calls, no libraries, no secrets.
   Answers live in localStorage under one versioned key, whitelisted fields
   only. User text is rendered with textContent, never as markup. */
(() => {
  const KEY = "alochef-onboarding-v1";
  const TEXT = ["restaurant","city","locations","website","google","contact","role","email","mobile","greeting","menu","hours","phone","relayText","relayEmail"];
  const RADIO = { voice:["Marco","Sofia"],
    pos:["Square","Clover","Toast","Something else","No point of sale"],
    plan:["Pay As You Grow, $99 a month plus 5% of completed phone orders","Unlimited, $399 a month","Groups, contact us"] };
  const CHECK = { languages:["English","Spanish"],
    services:["Pickup orders","Delivery questions","Reservation requests","Catering requests","Hours and directions"] };
  const LIMITS = { restaurant:90, city:60, website:220, google:300, contact:80, email:160, mobile:24, greeting:240, menu:300, hours:300, phone:24, relayText:24, relayEmail:160 };
  const LABELS = ["Restaurant","You","Voice","Menu and hours","Phones","Plan","Review"];
  const form = document.getElementById("obForm");
  if (!form) return;
  const $ = (id) => document.getElementById(id);
  const panels = [...form.querySelectorAll("[data-panel]")];
  let step = 0, furthest = 0;

  const clean = (v, max) => String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max || 300);
  const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 160;
  const isPhone = (v) => { const d = v.replace(/\D/g, ""); return d.length >= 10 && d.length <= 15 && /^[+()\-.\s\d]+$/.test(v); };
  const isUrl = (v) => { if (!v) return true; try { const u = new URL(v); return (u.protocol === "https:" || u.protocol === "http:") && !!u.hostname && !u.username && !u.password; } catch { return false; } };

  function read() {
    const d = {};
    TEXT.forEach((n) => { d[n] = clean(form.elements[n]?.value, LIMITS[n]); });
    Object.keys(RADIO).forEach((n) => { const v = form.querySelector(`input[name="${n}"]:checked`)?.value; d[n] = RADIO[n].includes(v) ? v : RADIO[n][0]; });
    Object.keys(CHECK).forEach((n) => { d[n] = [...form.querySelectorAll(`input[name="${n}"]:checked`)].map((i) => i.value).filter((v) => CHECK[n].includes(v)); });
    return d;
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: 1, step, furthest, data: read() }));
      $("saved").textContent = "Saved on this device";
    } catch { $("saved").textContent = "Saving is off in this browser"; }
  }
  function restore() {
    let raw;
    try { raw = localStorage.getItem(KEY); } catch { return false; }
    if (!raw) return false;
    let s;
    try { s = JSON.parse(raw); } catch { try { localStorage.removeItem(KEY); } catch {} return false; }
    if (!s || s.v !== 1 || typeof s.data !== "object" || !s.data) { try { localStorage.removeItem(KEY); } catch {} return false; }
    const d = s.data; let any = false;
    TEXT.forEach((n) => { if (typeof d[n] === "string" && form.elements[n]) { form.elements[n].value = clean(d[n], LIMITS[n]); if (d[n].trim()) any = true; } });
    Object.entries(RADIO).forEach(([n, ok]) => { if (ok.includes(d[n])) form.querySelectorAll(`input[name="${n}"]`).forEach((i) => { i.checked = i.value === d[n]; }); });
    Object.entries(CHECK).forEach(([n, ok]) => { if (Array.isArray(d[n])) form.querySelectorAll(`input[name="${n}"]`).forEach((i) => { i.checked = d[n].filter((v) => ok.includes(v)).includes(i.value); }); });
    furthest = Math.min(6, Math.max(0, Number.isInteger(s.furthest) ? s.furthest : 0));
    step = Math.min(furthest, Math.max(0, Number.isInteger(s.step) ? s.step : 0));
    return any;
  }

  function error(id, msg) {
    const el = $(id); if (!el) return false;
    el.parentElement.querySelector(".err")?.remove();
    el.removeAttribute("aria-invalid");
    if (!msg) return true;
    const p = document.createElement("p"); p.className = "err"; p.textContent = msg;
    p.id = id + "Err"; el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", p.id);
    el.parentElement.appendChild(p); return false;
  }
  function validate(n) {
    const d = read(); let ok = true; const req = (id, msg) => { if (!error(id, d[id] ? "" : msg)) ok = false; };
    if (n === 0) { req("restaurant", "Add the restaurant name."); req("city", "Add the city.");
      if (!error("website", isUrl(d.website) ? "" : "Use a full web address, or leave this blank.")) ok = false;
      if (!error("google", isUrl(d.google) ? "" : "Use a full web address, or leave this blank.")) ok = false; }
    if (n === 1) { req("contact", "Add your name.");
      if (!error("email", isEmail(d.email) ? "" : "Add an email we can reach you at.")) ok = false;
      if (!error("mobile", isPhone(d.mobile) ? "" : "Add a mobile number with area code.")) ok = false; }
    if (n === 2) { const bad = !d.languages.length; $("langErr").hidden = !bad; if (bad) ok = false; }
    if (n === 3) { req("hours", "Add your hours, even roughly. We confirm them with you.");
      if (!error("menu", isUrl(d.menu) ? "" : "Use a full web address, or leave this blank.")) ok = false; }
    if (n === 4) { if (!error("phone", isPhone(d.phone) ? "" : "Add the restaurant number with area code.")) ok = false;
      if (!error("relayText", isPhone(d.relayText) ? "" : "Add a mobile number for order texts.")) ok = false;
      if (!error("relayEmail", isEmail(d.relayEmail) ? "" : "Add an email for orders.")) ok = false; }
    if (!ok) form.querySelector('[aria-invalid="true"]')?.focus();
    return ok;
  }

  const rows = (d) => [
    ["Restaurant", [d.restaurant, d.city, d.locations, d.website, d.google].filter(Boolean).join("\n"), 0],
    ["You", [d.contact + (d.role ? ", " + d.role : ""), d.email, d.mobile].filter(Boolean).join("\n"), 1],
    ["Voice", [d.voice, d.languages.join(" and "), d.greeting].filter(Boolean).join("\n"), 2],
    ["Menu and hours", [d.menu || "Menu to come by email or on the setup call", d.hours, d.services.join(", ")].filter(Boolean).join("\n"), 3],
    ["Phones", ["Restaurant " + d.phone, "Texts to " + d.relayText, "Email to " + d.relayEmail, "Point of sale: " + d.pos].join("\n"), 4],
    ["Plan", d.plan + ". First 30 days free. No card taken on the setup page.", 5]
  ];
  function renderSummary() {
    const dl = $("summary"); dl.replaceChildren();
    rows(read()).forEach(([k, v, go]) => {
      const row = document.createElement("div"); row.className = "sum-row";
      const dt = document.createElement("dt"); dt.textContent = k;
      const dd = document.createElement("dd"); dd.style.whiteSpace = "pre-line"; dd.textContent = v;
      const b = document.createElement("button"); b.type = "button"; b.textContent = "Edit";
      b.setAttribute("aria-label", "Edit " + k); b.addEventListener("click", () => show(go));
      row.append(dt, dd, b); dl.appendChild(row);
    });
  }
  const summaryText = () => "AloChef setup\n\n" + rows(read()).map(([k, v]) => k + "\n" + v).join("\n\n") +
    "\n\nSent from the AloChef setup page. Please confirm the plan and test with our location before anything goes live.";

  const stepsEl = $("steps");
  LABELS.forEach((label, i) => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.type = "button"; b.dataset.go = i;
    const n = document.createElement("span"); n.className = "n"; n.textContent = i + 1;
    const t = document.createElement("span"); t.textContent = label;
    b.append(n, t);
    b.addEventListener("click", () => { if (i <= furthest) show(i); });
    li.appendChild(b); stepsEl.appendChild(li);
  });

  function show(n, focus = true) {
    step = n; furthest = Math.max(furthest, Math.min(n, 6));
    panels.forEach((p) => { p.hidden = Number(p.dataset.panel) !== n; });
    const done = n === 7;
    $("railCount").textContent = done ? "All set" : `Step ${n + 1} of 7`;
    $("railSub").textContent = done ? "Read it once, then send it or book the call." : "About five minutes. You can stop and come back.";
    $("barFill").style.width = ((Math.min(n, 6) + 1) / 7 * 100) + "%";
    $("bar").setAttribute("aria-valuenow", Math.min(n, 6) + 1);
    stepsEl.querySelectorAll("button").forEach((b, i) => {
      b.classList.toggle("done", i < n || done);
      if (i === n) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      b.disabled = i > furthest && !done;
    });
    $("back").hidden = n === 0;
    $("back").textContent = done ? "Back to review" : "Back";
    $("next").hidden = done;
    $("next").textContent = n === 6 ? "Finish and open dashboard" : "Continue";
    if (n === 6) renderSummary();
    if (done) {
      const d = read();
      const subject = encodeURIComponent("AloChef setup for " + (d.restaurant || "our restaurant"));
      const body = encodeURIComponent(summaryText());
      $("mailBtn").href = "https://mail.google.com/mail/?view=cm&fs=1&to=support%40alochef.ai&su=" + subject + "&body=" + body;
      $("mailAppBtn").href = "mailto:support@alochef.ai?subject=" + subject + "&body=" + body;
    }
    save();
    if (focus) { panels[n]?.querySelector("h2")?.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: "smooth" }); }
  }

  $("next").addEventListener("click", () => {
    if (step < 6 && !validate(step)) return;
    if (step === 6) {
      for (let i = 0; i <= 4; i++) if (!validate(i)) { show(i); return; }
      save(); location.assign("/dashboard"); return;
    }
    show(step + 1);
  });
  $("back").addEventListener("click", () => show(Math.max(0, step - 1)));
  form.addEventListener("submit", (e) => { e.preventDefault(); $("next").click(); });
  let t; form.addEventListener("input", () => { clearTimeout(t); t = setTimeout(save, 250); });
  form.addEventListener("change", save);
  $("startOver").addEventListener("click", () => {
    try { localStorage.removeItem(KEY); } catch {}
    form.reset(); furthest = 0; $("resume").hidden = true; show(0);
  });
  $("copyBtn").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(summaryText()); $("copyMsg").textContent = "Copied. Paste it anywhere you like."; }
    catch { $("copyMsg").textContent = "Copy is blocked in this browser. The email button carries the same summary."; }
  });

  if (restore()) $("resume").hidden = false;
  show(step, false);
  window.__onboarding = { validate, read, show, summaryText, isUrl, isEmail, isPhone, get step() { return step; } };
})();
