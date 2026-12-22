"use strict";
/* AloChef dashboard preview.
   Two views, never blurred. Demo data is a labeled sample pizzeria with made
   up numbers, calls and orders for Jay's walkthrough. Your live data is the
   honest view: zeros and empty states until a real location test passes.
   Reads only the whitelisted onboarding answers on this device. No account,
   no network calls, no library. User text is rendered with textContent only;
   there is no innerHTML in this file. Charts are hand built SVG.
   Feature systems carried over from the real app dashboard: pending and
   recent orders, revenue, peak hours, popular items, repeat guests, live
   order feed with status steps, call log with transcripts, order search and
   filters, CSV export, voice house rules, command palette. */
(() => {
  const $ = (id) => document.getElementById(id);
  if (!$("dashNav")) return;
  const NS = "http://www.w3.org/2000/svg";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const svgEl = (tag, attrs) => { const n = document.createElementNS(NS, tag); Object.entries(attrs || {}).forEach(([k, v]) => n.setAttribute(k, v)); return n; };
  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const money2 = (v) => "$" + v.toFixed(2);
  const num = (v) => Math.round(v).toLocaleString("en-US");
  const sum = (a) => a.reduce((x, y) => x + y, 0);

  /* ---------- Setup answers, whitelisted exactly like onboarding ---------- */
  const KEY = "alochef-onboarding-v1";
  const TEXT = ["restaurant","city","locations","website","google","contact","role","email","mobile","greeting","menu","hours","phone","relayText","relayEmail"];
  const LIMITS = { restaurant:90, city:60, locations:30, website:220, google:300, contact:80, role:30, email:160, mobile:24, greeting:240, menu:300, hours:300, phone:24, relayText:24, relayEmail:160 };
  const RADIO = { voice:["Marco","Sofia"], pos:["Square","Clover","Toast","Something else","No point of sale"], plan:["Pay As You Grow, $99 a month plus 5% of completed phone orders","Unlimited, $399 a month","Groups, contact us"] };
  const CHECK = { languages:["English","Spanish"], services:["Pickup orders","Delivery questions","Reservation requests","Catering requests","Hours and directions"] };
  const clean = (v, max) => typeof v === "string" ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max || 300) : "";
  const safeUrl = (v) => { try { const u = new URL(v); return (u.protocol === "https:" || u.protocol === "http:") && u.hostname && !u.username && !u.password ? u.href : ""; } catch { return ""; } };
  let raw = {};
  try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s?.v === 1 && s.data && typeof s.data === "object") raw = s.data; } catch {}
  const d = {};
  TEXT.forEach((n) => { d[n] = clean(raw[n], LIMITS[n]); });
  Object.entries(RADIO).forEach(([n, ok]) => { d[n] = ok.includes(raw[n]) ? raw[n] : ""; });
  Object.entries(CHECK).forEach(([n, ok]) => { d[n] = Array.isArray(raw[n]) ? raw[n].filter((v) => ok.includes(v)) : []; });
  const hasSetup = Boolean(d.restaurant && d.city && d.contact && d.email && d.phone);
  const VOICE = d.voice || "Marco";

  /* ---------- Sample data. Made up, labeled on screen, never live. ---------- */
  const HOURS = ["11a","12p","1p","2p","3p","4p","5p","6p","7p","8p","9p","10p"];
  const dayLabel = (back) => { const t = new Date(); t.setDate(t.getDate() - back); return t.toLocaleDateString("en-US", { weekday: "short" }); };
  const dateLabel = (back) => { const t = new Date(); t.setDate(t.getDate() - back); return t.toLocaleDateString("en-US", { month: "short", day: "numeric" }); };
  const MONTH_REV = [1380,1490,1560,1710,2240,2480,1890,1425,1545,1620,1785,2330,2560,1940,1460,1580,1665,1820,2410,2635,1995,1495,1610,1705,1860,2384,2612,1988,1836,2215];
  const MONTH_CALLS = [44,48,50,55,71,79,61,46,50,52,57,74,81,63,47,51,54,59,76,84,65,48,52,55,60,78,83,64,60,77];
  const SAMPLE = {
    today: { name: "Today", vs: "yesterday", labels: HOURS,
      revenue: [84,132,168,141,96,118,214,342,388,276,164,92],
      callsSeries: [3,5,7,6,4,5,8,11,12,8,5,3],
      orders: 48, answered: 76, deltaRev: 12.4, deltaCalls: 8.1, afterHours: 6, handoffs: 6,
      answerTime: "2.1s", avgDur: "2m 41s", es: 32, repeat: 38, guests: 61,
      outcomes: [48,19,4,6], peak: [3,5,7,6,4,5,8,11,12,8,5,3], itemScale: 1 },
    week: { name: "Last 7 days", vs: "the week before", labels: [6,5,4,3,2,1,0].map(dayLabel),
      revenue: [1988,1420,1585,1694,1836,2384,2215],
      callsSeries: [64,46,51,55,60,78,77],
      orders: 292, answered: 425, deltaRev: 9.6, deltaCalls: 6.8, afterHours: 34, handoffs: 27,
      answerTime: "2.2s", avgDur: "2m 38s", es: 31, repeat: 38, guests: 318,
      outcomes: [292,94,18,27], peak: [16,28,38,31,20,27,48,66,72,45,25,15], itemScale: 6.1 },
    month: { name: "Last 30 days", vs: "the month before", labels: MONTH_REV.map((_, i) => dateLabel(29 - i)),
      revenue: MONTH_REV, callsSeries: MONTH_CALLS,
      orders: 1246, answered: 1819, deltaRev: 14.2, deltaCalls: 11.3, afterHours: 148, handoffs: 116,
      answerTime: "2.2s", avgDur: "2m 40s", es: 30, repeat: 41, guests: 1054,
      outcomes: [1246,406,76,116], peak: [70,122,165,133,87,112,202,280,306,192,109,66], itemScale: 26 }
  };
  Object.values(SAMPLE).forEach((r) => { r.calls = sum(r.callsSeries); r.rev = sum(r.revenue); });
  const ITEMS = [["Pepperoni, large", 14], ["Margherita", 9], ["Garlic knots", 8], ["Caesar salad", 6], ["Meat lovers", 5], ["Tiramisu", 4]];
  const QUESTIONS = [["How late are you open?", 21], ["Do you deliver to my street?", 16], ["Gluten free crust?", 11], ["Catering for 30 people", 8], ["Where do I park for pickup?", 6]];
  const ORDERS = [
    { id: "1048", time: "7:42p", ago: "4 min", items: "Large pepperoni, extra basil · garlic knots · 2 sodas", phone: "••• 0142", lang: "EN", total: 46.80, status: "pending", note: "Pickup, read back and confirmed" },
    { id: "1047", time: "7:31p", ago: "15 min", items: "Margherita · Caesar salad, dressing on the side", phone: "••• 7781", lang: "ES", total: 38.25, status: "preparing", note: "Pedido en español, confirmado" },
    { id: "1046", time: "7:18p", ago: "28 min", items: "2 large cheese · wings, mild · tiramisu", phone: "••• 3309", lang: "EN", total: 71.40, status: "preparing", note: "Guest changed wings from hot to mild" },
    { id: "1045", time: "6:57p", ago: "49 min", items: "Meat lovers, well done · garlic knots", phone: "••• 9024", lang: "EN", total: 44.10, status: "ready", note: "Text and email sent to the counter" },
    { id: "1044", time: "6:40p", ago: "1 hr", items: "Veggie, no onion · minestrone", phone: "••• 5518", lang: "ES", total: 36.90, status: "ready", note: "Sin cebolla, repetido al final" },
    { id: "1043", time: "6:12p", ago: "1 hr", items: "Large pepperoni · large margherita · salad", phone: "••• 2267", lang: "EN", total: 68.75, status: "completed", note: "Regular, third order this month" },
    { id: "1042", time: "5:48p", ago: "2 hr", items: "Cheese, medium · garlic knots · lemonade", phone: "••• 6640", lang: "EN", total: 33.60, status: "completed", note: "Pickup" },
    { id: "1041", time: "5:21p", ago: "2 hr", items: "Supreme, extra mushrooms · tiramisu x2", phone: "••• 1185", lang: "ES", total: 52.30, status: "completed", note: "Para recoger" }
  ];
  const CALLS = [
    { time: "7:42p", dur: "2m 36s", lang: "EN", kind: "order", title: "Order captured · $46.80", sub: "Large pepperoni and garlic knots, pickup", phone: "••• 0142", status: "answered", label: "Order",
      turns: [[VOICE, "Thanks for calling, this is " + VOICE + ". What can I get started for you?"], ["Guest", "Large pepperoni, extra basil. And garlic knots."], [VOICE, "Got it. Anything to drink with that?"], ["Guest", "Two sodas. That is it."], [VOICE, "Reading it back: large pepperoni with extra basil, garlic knots, two sodas. Ready for pickup in about 20 minutes."]],
      foot: "Ticket texted and emailed to the counter · Order 1048" },
    { time: "7:31p", dur: "3m 04s", lang: "ES", kind: "order", title: "Order captured in Spanish · $38.25", sub: "Margherita and Caesar salad", phone: "••• 7781", status: "answered", label: "Order",
      turns: [[VOICE, "Gracias por llamar, le atiende " + VOICE + ". ¿Qué le preparo hoy?"], ["Guest", "Una margherita y una ensalada César, el aderezo aparte."], [VOICE, "Perfecto. Se lo repito: margherita y ensalada César con el aderezo aparte. ¿Correcto?"], ["Guest", "Correcto, gracias."]],
      foot: "Ticket texted and emailed to the counter · Order 1047" },
    { time: "7:05p", dur: "1m 12s", lang: "EN", kind: "human", title: "Catering for 40, handed to your team", sub: "Saturday office lunch, needs a human quote", phone: "••• 4419", status: "human", label: "Needs a human",
      turns: [[VOICE, "I can take the details and have the team call you back with a quote. How many guests, and what day?"], ["Guest", "Forty people, Saturday around noon."], [VOICE, "Noted, with this number. Someone from the restaurant will call you back tonight."]],
      foot: "In Needs a human · Callback number captured" },
    { time: "6:44p", dur: "0m 48s", lang: "EN", kind: "question", title: "Hours and parking, answered", sub: "Open until 10, pickup spots out front", phone: "••• 8802", status: "answered", label: "Question",
      turns: [["Guest", "How late are you open, and where do I park?"], [VOICE, "We are open until 10 tonight, and there are pickup spots right out front."]],
      foot: "Answered from your checked hours" },
    { time: "6:18p", dur: "2m 02s", lang: "ES", kind: "question", title: "Gluten free crust, answered in Spanish", sub: "Menu question, no order", phone: "••• 3370", status: "answered", label: "Question",
      turns: [["Guest", "¿Tienen masa sin gluten?"], [VOICE, "Sí, en tamaño mediano. La preparamos aparte, pero la cocina trabaja con harina, así que se lo confirmo con cuidado."]],
      foot: "Allergen wording from your reviewed menu" },
    { time: "5:56p", dur: "1m 31s", lang: "EN", kind: "human", title: "Guest asked for a manager", sub: "Cold delivery last week, callback captured", phone: "••• 9914", status: "human", label: "Needs a human",
      turns: [[VOICE, "I am sorry about that. I will put this in front of the manager right now with your number. Can you tell me what happened?"], ["Guest", "Last Friday the pizza arrived cold."], [VOICE, "Thank you for telling us. The manager will call you back this evening."]],
      foot: "In Needs a human · Nothing promised on your behalf" },
    { time: "5:21p", dur: "2m 49s", lang: "ES", kind: "order", title: "Order captured · $52.30", sub: "Supreme and two tiramisu, pickup", phone: "••• 1185", status: "answered", label: "Order",
      turns: [["Guest", "Una supreme con extra champiñones y dos tiramisú."], [VOICE, "Claro. Se lo repito antes de enviarlo a la cocina."]],
      foot: "Ticket texted and emailed to the counter · Order 1041" },
    { time: "10:24p", dur: "0m 39s", lang: "EN", kind: "question", title: "After hours, hours given", sub: "Closed, told when you reopen", phone: "••• 6027", status: "answered", label: "After hours",
      turns: [[VOICE, "We are closed for tonight and reopen tomorrow at 11. I can take the details if it is catering."]],
      foot: "After hours call, still answered" }
  ];
  const HUMAN = [
    ["Catering quote, 40 guests", "Saturday noon. Callback number captured at 7:05p."],
    ["Manager callback", "Cold delivery last Friday. Nothing promised on your behalf."],
    ["Large order for tomorrow", "12 pizzas for a school. Guest wants a person to confirm timing."]
  ];

  let mode = "demo", range = "week", callFilter = "all", orderFilter = "all";
  const data = () => {
    const r = SAMPLE[range];
    if (mode === "demo") return r;
    return { ...r, revenue: r.revenue.map(() => 0), callsSeries: r.callsSeries.map(() => 0), peak: r.peak.map(() => 0),
      outcomes: [0,0,0,0], calls: 0, rev: 0, orders: 0, answered: 0, deltaRev: 0, deltaCalls: 0,
      afterHours: 0, handoffs: 0, answerTime: "—", avgDur: "—", es: 0, repeat: 0, guests: 0, itemScale: 0 };
  };

  /* ---------- Chart helpers ---------- */
  let uid = 0;
  const smooth = (pts) => {
    if (pts.length < 3) return "M" + pts.map((p) => p.join(",")).join(" L");
    let s = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      s += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0]},${p2[1]}`;
    }
    return s;
  };
  function areaChart(host, labels, values, fmt, sub) {
    host.replaceChildren();
    const W = 780, H = 290, L = 8, R = 8, T = 18, B = 34, max = Math.max(...values, 1) * 1.14;
    const x = (i) => L + (W - L - R) * (values.length === 1 ? .5 : i / (values.length - 1));
    const y = (v) => T + (H - T - B) * (1 - v / max);
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": sub || "Chart" });
    const id = "g" + (++uid);
    const defs = svgEl("defs"), grad = svgEl("linearGradient", { id, x1: 0, y1: 0, x2: 0, y2: 1 });
    [["0%", "#C9F158", .42], ["62%", "#C9F158", .12], ["100%", "#C9F158", 0]].forEach(([o, c, a]) => grad.appendChild(svgEl("stop", { offset: o, "stop-color": c, "stop-opacity": a })));
    defs.appendChild(grad); svg.appendChild(defs);
    for (let i = 0; i <= 3; i++) {
      const gy = T + (H - T - B) * i / 3;
      svg.appendChild(svgEl("line", { x1: L, x2: W - R, y1: gy, y2: gy, class: "grid-line" }));
    }
    const pts = values.map((v, i) => [+x(i).toFixed(1), +y(v).toFixed(1)]);
    const line = smooth(pts);
    svg.appendChild(svgEl("path", { d: line + ` L${pts[pts.length-1][0]},${H-B} L${pts[0][0]},${H-B} Z`, fill: `url(#${id})`, class: "fade-in" }));
    svg.appendChild(svgEl("path", { d: line, class: "area-line draw" }));
    const every = values.length > 14 ? 5 : values.length > 8 ? 2 : 1;
    labels.forEach((lab, i) => {
      if (i % every && i !== labels.length - 1) return;
      const t = svgEl("text", { x: x(i), y: H - 10, class: "axis", "text-anchor": i === 0 ? "start" : i === labels.length - 1 ? "end" : "middle" });
      t.textContent = lab; svg.appendChild(t);
    });
    const cross = svgEl("line", { y1: T, y2: H - B, class: "cross" });
    const dot = svgEl("circle", { r: 6, class: "dot" });
    svg.append(cross, dot);
    const tip = el("div", "tip");
    host.append(svg, tip);
    const move = (e) => {
      const box = svg.getBoundingClientRect();
      const i = Math.max(0, Math.min(values.length - 1, Math.round(((e.clientX - box.left) / box.width * W - L) / (W - L - R) * (values.length - 1))));
      cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.classList.add("on");
      dot.setAttribute("cx", x(i)); dot.setAttribute("cy", y(values[i])); dot.classList.add("on");
      tip.replaceChildren(el("strong", "", fmt(values[i])), document.createTextNode(labels[i] + (mode === "demo" ? " · sample" : "")));
      tip.style.left = (x(i) / W * 100) + "%"; tip.style.top = (y(values[i]) / H * 100) + "%";
      tip.classList.add("on");
    };
    svg.addEventListener("pointermove", move);
    svg.addEventListener("pointerleave", () => { tip.classList.remove("on"); dot.classList.remove("on"); cross.classList.remove("on"); });
  }
  function barChart(host, labels, values, fmt, dark) {
    host.replaceChildren();
    const W = 780, H = 262, B = 34, T = 26, max = Math.max(...values, 1);
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Bar chart" });
    for (let i = 0; i <= 3; i++) svg.appendChild(svgEl("line", { x1: 0, x2: W, y1: T + (H - T - B) * i / 3, y2: T + (H - T - B) * i / 3, class: "grid-line" }));
    const slot = W / values.length, bw = Math.min(46, slot * .62), top = values.indexOf(max);
    values.forEach((v, i) => {
      const h = v ? Math.max(6, (H - T - B) * v / max) : 3;
      const bx = slot * i + (slot - bw) / 2;
      const r = svgEl("rect", { x: bx, y: H - B - h, width: bw, height: h, rx: Math.min(11, bw / 2), class: "bar fade-in",
        fill: !v ? "var(--surface-2)" : i === top ? "#C9F158" : dark ? "#7E9B6E" : "#4A7050", opacity: v && i !== top ? .88 : 1 });
      const title = svgEl("title"); title.textContent = labels[i] + ": " + fmt(v) + (mode === "demo" ? " (sample)" : ""); r.appendChild(title);
      svg.appendChild(r);
      if (v && (values.length <= 12 || i === top)) {
        const t = svgEl("text", { x: bx + bw / 2, y: H - B - h - 8, class: "axis", "text-anchor": "middle", "font-weight": i === top ? 700 : 500 });
        t.textContent = num(v); svg.appendChild(t);
      }
      const every = values.length > 14 ? 5 : 1;
      if (!(i % every) || i === values.length - 1) {
        const t = svgEl("text", { x: bx + bw / 2, y: H - 10, class: "axis", "text-anchor": "middle" });
        t.textContent = labels[i]; svg.appendChild(t);
      }
    });
    host.appendChild(svg);
  }
  function spark(values) {
    const W = 220, H = 38, max = Math.max(...values, 1), min = Math.min(...values, 0);
    const pts = values.map((v, i) => [+(W * i / Math.max(1, values.length - 1)).toFixed(1), +(4 + (H - 8) * (1 - (v - min) / Math.max(1, max - min))).toFixed(1)]);
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "spark", "aria-hidden": "true", preserveAspectRatio: "none" });
    svg.appendChild(svgEl("path", { d: smooth(pts) + ` L${W},${H} L0,${H} Z`, fill: "rgba(201,241,88,.35)" }));
    svg.appendChild(svgEl("path", { d: smooth(pts), fill: "none", stroke: "#5C7A4E", "stroke-width": 2.4, "stroke-linecap": "round" }));
    return svg;
  }
  function countUp(node, value, fmt) {
    if (reduced || !value) { node.textContent = fmt(value); return; }
    const start = performance.now(), dur = 850;
    const step = (t) => { const p = Math.min(1, (t - start) / dur); node.textContent = fmt(value * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function wave(host, bars, seed) {
    host.replaceChildren();
    for (let i = 0; i < bars; i++) {
      const b = el("i");
      const h = 22 + Math.abs(Math.sin(i * 1.7 + seed) * 58) + Math.abs(Math.sin(i * .43 + seed)) * 20;
      b.style.height = Math.min(100, h) + "%";
      b.style.animationDelay = (i * 55) + "ms";
      host.appendChild(b);
    }
  }
  const emptyBox = (title, text) => {
    const n = el("div", "empty");
    n.append(el("span", "empty-mark", "0"), el("h3", "", title), el("p", "", text));
    return n;
  };

  /* ---------- Render ---------- */
  function kpiCard(label, value, fmt, sub, delta, series) {
    const c = el("article", "kpi"), top = el("div", "kpi-top");
    top.appendChild(el("span", "kpi-label", label));
    if (delta) top.appendChild(el("span", "kpi-delta", delta));
    const v = el("strong", "kpi-value");
    c.append(top, v, el("p", "kpi-sub", sub));
    if (series) c.appendChild(spark(series));
    countUp(v, value, fmt);
    return c;
  }
  function renderOverview(r) {
    const demo = mode === "demo";
    $("kpis").replaceChildren(
      kpiCard("Calls answered", r.answered, num, demo ? r.calls + " calls came in, " + r.afterHours + " after hours" : "Starts after your phone test", demo ? "+" + r.deltaCalls + "%" : "", r.callsSeries),
      kpiCard("Orders captured", r.orders, num, demo ? "Read back, then texted and emailed" : "No invented numbers here", demo ? Math.round(r.orders / r.calls * 100) + "% of calls" : "", r.revenue),
      kpiCard("Order value", r.rev, money, demo ? "Captured tickets only, " + r.name.toLowerCase() : "Your first ticket lands here", demo ? "+" + r.deltaRev + "%" : "", r.revenue),
      kpiCard("Average ticket", r.orders ? r.rev / r.orders : 0, (v) => "$" + v.toFixed(2), demo ? r.repeat + "% of guests are regulars" : "Thirty days free, no card taken", demo ? r.es + "% Spanish" : "", r.callsSeries)
    );
    countUp($("heroMoney"), r.rev, money);
    $("heroSub").textContent = demo ? r.name + " at a sample pizzeria. Hover the line." : "Nothing yet, and we will not pretend otherwise.";
    $("heroDelta").textContent = demo ? "▲ " + r.deltaRev + "% vs " + r.vs : "Live · $0";
    areaChart($("heroChart"), r.labels, r.revenue, money, "Order value chart");
    const best = r.revenue.indexOf(Math.max(...r.revenue));
    $("heroFootL").replaceChildren(el("strong", "", demo ? r.labels[best] + " carried the rush" : "Your rush will show here"), document.createTextNode(demo ? "  ·  " + money(r.revenue[best]) + " in phone orders" : ""));
    $("heroFootR").textContent = demo ? r.handoffs + " calls handed to a human, on purpose" : "Test pending";

    // Answered ring
    const pct = r.calls ? r.answered / r.calls * 100 : 0, C = 2 * Math.PI * 78;
    const svg = svgEl("svg", { viewBox: "0 0 190 190", width: 190, height: 190, role: "img", "aria-label": "Answered " + pct.toFixed(1) + " percent" });
    svg.appendChild(svgEl("circle", { cx: 95, cy: 95, r: 78, fill: "none", stroke: "var(--surface-2)", "stroke-width": 15 }));
    const arc = svgEl("circle", { cx: 95, cy: 95, r: 78, fill: "none", stroke: "#9BCB3B", "stroke-width": 15, "stroke-linecap": "round",
      "stroke-dasharray": C, "stroke-dashoffset": C * (1 - pct / 100), transform: "rotate(-90 95 95)" });
    svg.appendChild(arc);
    const center = el("div", "ring-center");
    center.append(el("strong", "", demo ? pct.toFixed(1) + "%" : "0"), el("span", "", demo ? "answered" : "calls yet"));
    $("ringWrap").replaceChildren(svg, center);
    $("ringFacts").replaceChildren(...[
      ["Picked up in", r.answerTime], ["Average call", r.avgDur],
      ["After hours", demo ? r.afterHours + " calls" : "—"], ["Handed to your team", demo ? r.handoffs + " calls" : "—"]
    ].map(([k, v]) => { const n = el("div"); n.append(el("dt", "", k), el("dd", "", v)); return n; }));

    const peakI = r.peak.indexOf(Math.max(...r.peak));
    $("peakNote").textContent = demo ? "Busiest at " + HOURS[peakI] + " · " + r.peak[peakI] + " calls" : "No calls yet";
    barChart($("peakChart"), HOURS, r.peak, (v) => v + " calls");

    // Outcomes donut
    const names = ["Orders", "Questions", "Catering", "Needs a human"];
    const colors = ["#9BCB3B", "#4A7050", "#D9B36A", "#C96F4A"];
    const total = sum(r.outcomes), DC = 2 * Math.PI * 66;
    const dsvg = svgEl("svg", { viewBox: "0 0 168 168", width: 168, height: 168, role: "img", "aria-label": "Call outcomes" });
    dsvg.appendChild(svgEl("circle", { cx: 84, cy: 84, r: 66, fill: "none", stroke: "var(--surface-2)", "stroke-width": 24 }));
    let off = 0;
    r.outcomes.forEach((v, i) => {
      if (!v || !total) return;
      const frac = v / total;
      dsvg.appendChild(svgEl("circle", { cx: 84, cy: 84, r: 66, fill: "none", stroke: colors[i], "stroke-width": 24,
        "stroke-dasharray": Math.max(0, DC * frac - 3) + " " + DC, "stroke-dashoffset": -DC * off, transform: "rotate(-90 84 84)" }));
      off += frac;
    });
    const dc = svgEl("text", { x: 84, y: 84, "text-anchor": "middle", "font-size": 30, "font-weight": 700, fill: "var(--ink)", "letter-spacing": "-1" });
    dc.textContent = num(total);
    const dl = svgEl("text", { x: 84, y: 106, "text-anchor": "middle", "font-size": 10, fill: "var(--muted)", "font-family": "var(--f-mono)", "letter-spacing": "1.5" });
    dl.textContent = "CALLS";
    dsvg.append(dc, dl);
    $("donut").replaceChildren(dsvg);
    $("donutLegend").replaceChildren(...names.map((n, i) => {
      const li = el("li"), sw = el("i"); sw.style.background = colors[i];
      li.append(sw, document.createTextNode(n), el("strong", "", num(r.outcomes[i])), el("small", "", total ? Math.round(r.outcomes[i] / total * 100) + "%" : "—"));
      return li;
    }));

    // Languages
    const esCalls = Math.round(r.calls * r.es / 100);
    const lb = $("langBody"); lb.replaceChildren();
    if (!demo) lb.appendChild(emptyBox("No calls yet", "English and Spanish will split out here once your test calls pass."));
    else {
      const big = el("div", "lang-big");
      big.append(el("strong", "", r.es + "%"), el("span", "", "of calls were in Spanish. Same menu, same care, no one put on hold for a translator."));
      const bar = el("div", "split-bar");
      const a = el("i"); a.style.width = (100 - r.es) + "%"; a.style.background = "#4A7050";
      const b = el("i"); b.style.width = r.es + "%"; b.style.background = "#C9F158";
      bar.append(a, b);
      const leg = el("ul", "legend split-legend");
      [["English", r.calls - esCalls, "#4A7050"], ["Español", esCalls, "#9BCB3B"]].forEach(([n, v, c]) => {
        const li = el("li"), sw = el("i"); sw.style.background = c;
        li.append(sw, document.createTextNode(n), el("strong", "", num(v) + " calls"));
        leg.appendChild(li);
      });
      lb.append(big, bar, leg, el("p", "card-copy small", VOICE + " switches the second a guest does."));
    }

    // Heatmap: day factors over the hour shape, sample only
    const hm = $("heatmap"); hm.replaceChildren();
    const heat = el("div", "heat"), head = el("div", "heat-row heat-head");
    head.appendChild(el("span", "", ""));
    HOURS.forEach((h) => head.appendChild(el("span", "", h)));
    heat.appendChild(head);
    const factors = [.72, .78, .84, .92, 1.22, 1.3, .98];
    factors.forEach((f, di) => {
      const row = el("div", "heat-row");
      row.appendChild(el("span", "", dayLabel(6 - di)));
      const base = SAMPLE.week.peak, mx = Math.max(...base) * 1.3;
      base.forEach((v, hi) => {
        const c = el("span", "heat-cell");
        if (demo) {
          const val = v * f * (1 + Math.sin(di * 2.3 + hi * 1.1) * .12), p = Math.min(1, val / mx);
          c.style.background = p > .82 ? "#C9F158" : `rgba(var(--heat),${(.14 + p * .8).toFixed(2)})`;
          c.title = dayLabel(6 - di) + " " + HOURS[hi] + " · sample";
        }
        row.appendChild(c);
      });
      heat.appendChild(row);
    });
    hm.appendChild(heat);
    if (!demo) hm.appendChild(el("p", "card-copy small", "Blank on purpose. Your real rush paints this in."));

    renderFeed($("orderFeed"), demo ? ORDERS.slice(0, 5) : []);
    renderPopular($("popular"), r);
    renderPopular($("menuPopular"), r);
    $("menuPopularTitle").textContent = demo ? "In the demo" : "Nothing sold by phone yet";

    $("humanCount").textContent = demo ? HUMAN.length : 0;
    $("humanTitle").textContent = demo ? HUMAN.length + " waiting on your team" : "Nothing waiting";
    $("humanQueue").replaceChildren(...(demo ? HUMAN.map(([t, p]) => {
      const n = el("div", "human-item"), body = el("div");
      body.append(el("strong", "", t), el("p", "", p));
      n.append(el("span", "human-dot"), body); return n;
    }) : [el("p", "card-copy", "Complaints, big catering and anything unclear land here with a callback number. The voice never bluffs its way through them.")]));
  }
  function renderPopular(host, r) {
    host.replaceChildren();
    if (mode !== "demo") { host.appendChild(el("p", "card-copy", "Your phone best sellers appear after real tickets. We will not guess them.")); return; }
    const wrap = el("div", "bars"), mx = ITEMS[0][1];
    ITEMS.forEach(([name, n]) => {
      const row = el("div", "bar-row"), track = el("div", "bar-track"), fill = el("div", "bar-fill");
      fill.style.width = (n / mx * 100) + "%"; track.appendChild(fill);
      row.append(el("span", "", name), el("strong", "", num(n * r.itemScale)), track);
      wrap.appendChild(row);
    });
    host.appendChild(wrap);
  }
  const STATUS = { pending: "New", preparing: "In the kitchen", ready: "Ready", completed: "Done" };
  function ticket(o) {
    const n = el("article", "ticket");
    const time = el("div", "t-time"); time.append(el("strong", "", o.time), document.createTextNode(o.ago));
    const main = el("div", "t-main"), title = el("strong", "", "#" + o.id + " · " + o.items);
    title.appendChild(el("span", "lang-tag", o.lang));
    main.append(title, el("p", "", o.note + " · Guest " + o.phone));
    const side = el("div", "t-side");
    side.append(el("span", "t-money", money2(o.total)), el("span", "status st-" + o.status, STATUS[o.status]));
    n.append(time, main, side);
    return n;
  }
  function renderFeed(host, list) {
    host.replaceChildren();
    if (!list.length) { host.appendChild(emptyBox("No orders yet", "After the relay test, each captured ticket and its delivery state shows here, newest first.")); return; }
    const feed = el("div", "feed");
    list.forEach((o) => feed.appendChild(ticket(o)));
    host.appendChild(feed);
  }

  function chips(host, options, current, pick) {
    host.replaceChildren(...options.map(([id, label]) => {
      const b = el("button", "", label); b.type = "button"; b.dataset.chip = id;
      b.setAttribute("aria-pressed", String(id === current));
      b.addEventListener("click", () => pick(id));
      return b;
    }));
  }
  function renderCalls(r) {
    const demo = mode === "demo";
    $("callsChartTitle").textContent = "Calls · " + r.name.toLowerCase();
    $("callsChartNote").textContent = demo ? r.calls + " calls, " + r.afterHours + " after hours" : "No calls yet";
    barChart($("callsChart"), r.labels, r.callsSeries, (v) => v + " calls");
    $("topQuestions").replaceChildren(...(demo ? QUESTIONS.map(([q, n]) => {
      const row = el("div", "q-row");
      row.append(el("span", "", q), el("strong", "", num(n * Math.max(1, r.itemScale / 6.1)) + "×"));
      return row;
    }) : [el("p", "card-copy", "The questions your guests repeat will collect here, so the menu and hours can answer them better.")]));
    chips($("callChips"), [["all","All calls"],["order","Orders"],["question","Questions"],["human","Needs a human"],["es","Español"]], callFilter,
      (id) => { callFilter = id; renderCalls(data()); });
    const host = $("callLog"); host.replaceChildren();
    $("callLogTitle").textContent = demo ? "Recent calls · sample" : "Recent calls";
    if (!demo) { host.appendChild(emptyBox("No calls yet", "Once your number passes a real test, answered calls, language, outcome and the transcript land here. We will not fill your log with sample guests.")); return; }
    const list = CALLS.filter((c) => callFilter === "all" || (callFilter === "es" ? c.lang === "ES" : c.kind === callFilter));
    if (!list.length) { host.appendChild(el("p", "card-copy", "No sample calls in that slice.")); return; }
    list.forEach((c, idx) => {
      const row = el("article", "call-row" + (idx === 0 && callFilter === "all" ? " open" : ""));
      const head = el("button", "call-head"); head.type = "button";
      head.setAttribute("aria-expanded", String(row.classList.contains("open")));
      const time = el("div", "t-time"); time.append(el("strong", "", c.time), document.createTextNode(c.phone));
      const main = el("div", "t-main"), title = el("strong", "", c.title);
      title.appendChild(el("span", "lang-tag", c.lang));
      main.append(title, el("p", "", c.sub));
      const chev = svgEl("svg", { viewBox: "0 0 24 24", width: 18, height: 18, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", class: "call-chev", "aria-hidden": "true" });
      chev.appendChild(svgEl("path", { d: "m6 9 6 6 6-6" }));
      head.append(time, main, el("span", "call-dur", c.dur), el("span", "status st-" + c.status, c.label), chev);
      const body = el("div", "transcript");
      body.hidden = !row.classList.contains("open");
      const w = el("div", "wave"); wave(w, 56, idx * 2.7 + 1); body.appendChild(w);
      c.turns.forEach(([who, text]) => { const t = el("div", "turn"); t.append(el("span", "", who), el("p", "", text)); body.appendChild(t); });
      const foot = el("div", "transcript-foot");
      foot.append(el("span", "", c.foot), el("span", "", "Sample transcript"));
      body.appendChild(foot);
      head.addEventListener("click", () => { const open = row.classList.toggle("open"); body.hidden = !open; head.setAttribute("aria-expanded", String(open)); });
      row.append(head, body);
      host.appendChild(row);
    });
  }
  function renderOrders(r) {
    const demo = mode === "demo";
    $("orderKpis").replaceChildren(
      kpiCard("Orders", r.orders, num, demo ? r.name + ", all read back" : "Your first ticket lands here", "", r.revenue),
      kpiCard("Order value", r.rev, money, demo ? "Captured tickets only" : "No guessed revenue", demo ? "+" + r.deltaRev + "%" : "", r.revenue),
      kpiCard("In Spanish", demo ? Math.round(r.orders * r.es / 100) : 0, num, demo ? r.es + "% of phone orders" : "English and Spanish, ready to test", "", r.callsSeries)
    );
    chips($("orderChips"), [["all","All"],["pending","New"],["preparing","In the kitchen"],["ready","Ready"],["completed","Done"]], orderFilter,
      (id) => { orderFilter = id; renderOrders(data()); });
    const host = $("orderList"); host.replaceChildren();
    if (!demo) { host.appendChild(emptyBox("No orders yet", "Orders relay by text and email today. After the relay test, each ticket and its delivery state shows here.")); return; }
    const q = ($("orderSearch").value || "").trim().toLowerCase();
    const list = ORDERS.filter((o) => (orderFilter === "all" || o.status === orderFilter) &&
      (!q || (o.id + " " + o.items + " " + o.phone + " " + o.note).toLowerCase().includes(q)));
    if (!list.length) { host.appendChild(el("p", "card-copy", "No sample orders match that. Clear the search or pick another status.")); return; }
    const feed = el("div", "feed");
    list.forEach((o) => feed.appendChild(ticket(o)));
    host.appendChild(feed);
    host.appendChild(el("p", "card-copy small", "Showing the latest sample tickets. The full log exports to CSV."));
  }
  function renderRevenue(r) {
    const demo = mode === "demo";
    const days = range === "today" ? 1 : range === "week" ? 7 : 30;
    const best = Math.max(...r.revenue);
    $("revKpis").replaceChildren(
      kpiCard("Order value", r.rev, money, demo ? r.name : "Nothing captured yet", demo ? "+" + r.deltaRev + "%" : "", r.revenue),
      kpiCard("Per day", r.rev / days, money, demo ? "Phone orders only" : "Starts with your first ticket", "", r.revenue),
      kpiCard(range === "today" ? "Best hour" : "Best day", best, money, demo ? r.labels[r.revenue.indexOf(best)] + " carried it" : "Your rush will show here", "", r.callsSeries),
      kpiCard("Average ticket", r.orders ? r.rev / r.orders : 0, (v) => "$" + v.toFixed(2), demo ? r.orders + " tickets" : "No tickets yet", "", r.callsSeries)
    );
    $("revChartTitle").textContent = r.name + (demo ? " · sample" : "");
    $("revDelta").textContent = demo ? "▲ " + r.deltaRev + "% vs " + r.vs : "Live · $0";
    areaChart($("revChart"), r.labels, r.revenue, money, "Revenue chart");
    const split = $("revSplit"); split.replaceChildren();
    if (!demo) split.appendChild(el("p", "card-copy", "Language and daypart split out here after real tickets, with the method on the screen."));
    else {
      const rows = [["English", 100 - r.es, "#4A7050"], ["Español", r.es, "#9BCB3B"], ["Lunch", 34, "#D9B36A"], ["Dinner", 66, "#C96F4A"]];
      const wrap = el("div", "bars");
      rows.forEach(([n, p, c]) => {
        const row = el("div", "bar-row"), track = el("div", "bar-track"), fill = el("div", "bar-fill");
        fill.style.width = p + "%"; fill.style.background = c; track.appendChild(fill);
        row.append(el("span", "", n), el("strong", "", money(r.rev * p / 100)), track);
        wrap.appendChild(row);
      });
      split.append(wrap, el("p", "card-copy small", "Sample split of captured ticket value. Not a savings claim."));
    }
    $("repeatNote").textContent = demo ? r.guests + " guests by phone · sample" : "No guests yet";
    const rb = $("repeatBody"); rb.replaceChildren();
    if (!demo) rb.appendChild(el("p", "card-copy", "Regulars count only from your own real tickets. Guest memory is not switched on or claimed until it is proven at your location."));
    else {
      const big = el("div", "lang-big");
      big.append(el("strong", "", r.repeat + "%"), el("span", "", "of phone guests had ordered before, counted from ticket phone numbers in this sample. The rest were first timers your team never had to put on hold."));
      const bar = el("div", "split-bar");
      const a = el("i"); a.style.width = r.repeat + "%"; a.style.background = "#C9F158";
      const b = el("i"); b.style.width = (100 - r.repeat) + "%"; b.style.background = "#4A7050";
      bar.append(a, b);
      rb.append(big, bar);
    }
  }

  /* ---------- Shell ---------- */
  const ICONS = {
    overview: ["M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"],
    calls: ["M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"],
    orders: ["M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21Z", "M9 8h6M9 12h6"],
    revenue: ["M4 19V5", "M4 19h16", "M7 15l4-5 3 3 5-7"],
    menu: ["M7 3v8M4.5 3v4a2.5 2.5 0 0 0 5 0V3M7 11v10", "M17 3c-2 0-3 3-3 6 0 2 1 3 3 3v9"],
    voice: ["M4 10v4M8 7v10M12 4v16M16 8v8M20 10v4"],
    phone: ["M7 3h10v18H7z", "M11 18h2"],
    pos: ["M4 5h16v11H4z", "M9 20h6M12 16v4"],
    billing: ["M3 6h18v13H3z", "M3 10h18"],
    settings: ["M5 7h9M18 7h1M5 12h3M12 12h7M5 17h11M20 17h-1", "M16 7a2 2 0 1 0 0-.01M10 12a2 2 0 1 0 0-.01M18 17a2 2 0 1 0 0-.01"]
  };
  const SECTIONS = [["overview","Overview"],["calls","Calls"],["orders","Orders"],["revenue","Revenue"],["menu","Menu"],["voice","Voice"],["phone","Phone"],["pos","Point of sale"],["billing","Billing"],["settings","Settings"]];
  const icon = (id) => {
    const s = svgEl("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 1.7, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" });
    (ICONS[id] || []).forEach((p) => s.appendChild(svgEl("path", { d: p })));
    return s;
  };
  function show(name, focus = true) {
    if (!SECTIONS.some(([id]) => id === name)) name = "overview";
    document.querySelectorAll("[data-section]").forEach((p) => { p.hidden = p.dataset.section !== name; });
    document.querySelectorAll("#dashNav button").forEach((b) => {
      if (b.dataset.go === name) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
    if (focus) { scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }); document.querySelector(`[data-section="${name}"] h1, [data-section="${name}"] h2`)?.focus({ preventScroll: true }); }
  }
  function renderNav(r) {
    const notes = { calls: mode === "demo" ? num(r.calls) : "0", orders: mode === "demo" ? num(r.orders) : "0",
      revenue: mode === "demo" ? money(r.rev) : "$0", menu: "Setup", voice: VOICE, phone: "Test", pos: "Later", billing: "Free" };
    $("dashNav").replaceChildren(...SECTIONS.map(([id, label]) => {
      const b = el("button"); b.type = "button"; b.dataset.go = id;
      b.append(icon(id), el("span", "", label));
      if (id === "overview" && mode === "demo") b.appendChild(el("span", "nav-badge", String(HUMAN.length)));
      else if (notes[id]) b.appendChild(el("small", "nav-note", notes[id]));
      b.addEventListener("click", () => show(id));
      return b;
    }));
    const current = document.querySelector("[data-section]:not([hidden])")?.dataset.section || "overview";
    document.querySelectorAll("#dashNav button").forEach((b) => { if (b.dataset.go === current) b.setAttribute("aria-current", "page"); });
  }

  /* ---------- Setup personalization ---------- */
  const set = (id, value) => { if (value) $(id).textContent = value; };
  set("factHours", d.hours); set("factServices", d.services.join(", "));
  set("factPhone", d.phone); set("factRelayText", d.relayText); set("factRelayEmail", d.relayEmail);
  set("posName", d.pos === "No point of sale" ? "Text and email relay" : d.pos);
  if (d.pos === "No point of sale") { $("posPill").textContent = "Relay first"; $("posText").textContent = "No point of sale is fine. We test text and email delivery first, with no hardware to buy."; }
  set("billingPlan", d.plan);
  set("setRestaurant", d.restaurant);
  set("setCity", [d.city, d.locations].filter(Boolean).join(" · "));
  set("setContact", [d.contact && d.contact + (d.role ? ", " + d.role : ""), d.email, d.mobile].filter(Boolean).join("\n"));
  set("setWebsite", safeUrl(d.website) || d.website);
  const menuUrl = safeUrl(d.menu);
  if (menuUrl) {
    $("menuPill").textContent = "Review pending";
    $("menuText").textContent = "We have a menu link from setup. A person checks items, prices, modifiers and allergens before the voice uses it.";
    const a = el("a", "", menuUrl); a.href = menuUrl; a.target = "_blank"; a.rel = "noopener";
    $("menuLinkWrap").appendChild(a);
  }
  $("voiceName").textContent = VOICE;
  $("railVoiceName").textContent = VOICE;
  if (d.languages.length) $("voiceLangs").textContent = d.languages.join(" · ");
  $("voiceText").textContent = VOICE + " is warm, quick, and careful with modifiers" +
    (d.languages.length ? ", in " + d.languages.join(" and ") : ", in English and Spanish") +
    ". The test call still has to pass before guests hear anything.";
  wave($("railWave"), 30, 2); wave($("voiceWave"), 64, 5);

  const RULES = [
    ["Read every order back", "Items, modifiers and pickup time, before the guest hangs up.", true],
    ["Suggest one add on", "Garlic knots or a drink, once, never a sales script.", true],
    ["Spanish the second they switch", "Same menu, same care, no transfer.", true],
    ["Complaints go to a human", "Captured with a callback number. Nothing promised for you.", true],
    ["After hours, still answered", "Hours given, catering details captured.", false]
  ];
  $("voiceRules").replaceChildren(...RULES.map(([t, p, on]) => {
    const row = el("div", "rule"), body = el("div");
    body.append(el("strong", "", t), el("p", "", p));
    const sw = el("button", "switch"); sw.type = "button"; sw.setAttribute("role", "switch");
    sw.setAttribute("aria-checked", String(on)); sw.setAttribute("aria-label", t);
    sw.addEventListener("click", () => sw.setAttribute("aria-checked", String(sw.getAttribute("aria-checked") !== "true")));
    row.append(body, sw);
    return row;
  }));

  const checks = [
    [hasSetup, "Setup answers", hasSetup ? "Restaurant, contact, voice, phones and plan are saved on this device." : "Five minutes, and Jay does it with you.", "settings"],
    [false, "Menu review", menuUrl ? "Link on file. Human review is still pending." : "Hand Jay the menu. A person checks every price.", "menu"],
    [false, "Voice test calls", VOICE + " handles your real calls before guests hear a word.", "voice"],
    [false, "Phone and relay test", "Forwarding stays untouched until text and email delivery pass.", "phone"],
    [false, d.pos && d.pos !== "No point of sale" ? d.pos + " ticket test" : "Point of sale decision",
      d.pos && d.pos !== "No point of sale" ? "No connected badge until a real ticket passes." : "Relay can launch first. Deeper routes wait for proof.", "pos"],
    [false, "Go live with Jay", "Thirty days free, start date in writing, Jay on the line.", "billing"]
  ];
  $("checkCount").textContent = checks.filter(([done]) => done).length + " of " + checks.length + " done";
  $("checklist").replaceChildren(...checks.map(([done, title, text, go], i) => {
    const li = el("li", done ? "done" : ""), body = el("div");
    const b = el("button", "", done ? "View" : "Open"); b.type = "button"; b.addEventListener("click", () => show(go));
    body.append(el("strong", "", title), el("p", "", text), b);
    li.append(el("span", "n", done ? "✓" : String(i + 1)), body);
    return li;
  }));

  /* ---------- Mode, range, export, palette ---------- */
  function renderAll() {
    const r = data(), demo = mode === "demo";
    $("app").dataset.mode = mode;
    document.querySelectorAll("[data-mode-btn]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modeBtn === mode)));
    $("sampleStrip").hidden = !demo; $("liveStrip").hidden = demo;
    $("railShop").textContent = demo ? "Sample pizzeria" : (d.restaurant || "Your restaurant");
    $("railCity").textContent = demo ? "Demo walkthrough" : ([d.city, d.locations].filter(Boolean).join(" · ") || "Setup preview");
    $("shopAvatar").textContent = (demo ? "S" : (d.restaurant || "Y")).trim().charAt(0).toUpperCase() || "A";
    $("shopTag").textContent = demo ? "Demo" : "Live";
    $("railVoiceState").textContent = demo ? "On the phones" : "Test pending";
    $("railVoiceText").textContent = demo ? "English and Spanish, every ring. Sample service." : "Not answering guests yet. Your test comes first.";
    $("headEyebrow").textContent = demo ? "Dinner service · Sample pizzeria" : ((d.restaurant || "Your restaurant") + " · Live");
    $("headLede").textContent = demo
      ? "Every ring answered, every order read back, every ticket sent to your team. This is what the owner sees."
      : "Your real view, starting at zero. Flip to demo data any time to see where this is headed.";
    $("footNote").textContent = demo ? "Demo mode. Sample numbers only." : "Live mode. Real numbers only.";
    $("greetingText").textContent = demo
      ? "“Thanks for calling, this is " + VOICE + ". What can I get started for you?”"
      : (d.greeting ? "Your greeting note: " + d.greeting : "Your greeting gets written and tested with Jay.");
    if (!hasSetup) {
      $("liveStripTitle").textContent = "No restaurant saved on this device yet.";
      $("liveStripText").textContent = "Finish the five minute setup, or just let Jay walk you through the demo.";
    }
    const recap = el("div", "recap");
    recap.append(el("small", "", demo ? "Sample recap" : "Your recap"),
      document.createTextNode(demo
        ? r.calls + " calls, " + r.orders + " tickets, " + money(r.rev) + " in phone orders. " + HUMAN.length + " things need a human. Guests kept asking how late you are open."
        : "Nothing to recap yet. The first one arrives after your first real service."));
    $("recapPreview").replaceChildren(recap);
    renderNav(r); renderOverview(r); renderCalls(r); renderOrders(r); renderRevenue(r);
  }
  document.querySelectorAll("[data-mode-btn]").forEach((b) => b.addEventListener("click", () => { mode = b.dataset.modeBtn; renderAll(); }));
  $("stripLive").addEventListener("click", () => { mode = "live"; renderAll(); });
  $("stripDemo").addEventListener("click", () => { mode = "demo"; renderAll(); });
  document.querySelectorAll("#rangeGroup button").forEach((b) => b.addEventListener("click", () => {
    range = b.dataset.range;
    document.querySelectorAll("#rangeGroup button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    renderAll();
  }));
  document.querySelectorAll("[data-go]").forEach((b) => { if (!b.closest("#dashNav")) b.addEventListener("click", () => show(b.dataset.go)); });
  $("orderSearch").addEventListener("input", () => renderOrders(data()));

  function exportCsv() {
    const rows = [["Order", "Time", "Items", "Guest", "Language", "Total", "Status", "Data"]];
    if (mode === "demo") ORDERS.forEach((o) => rows.push([o.id, o.time, o.items, o.phone, o.lang, o.total.toFixed(2), STATUS[o.status], "Sample"]));
    const csv = rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\n");
    const a = el("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = mode === "demo" ? "alochef-sample-orders.csv" : "alochef-orders.csv";
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  $("exportTop").addEventListener("click", exportCsv);
  $("exportOrders").addEventListener("click", exportCsv);

  const palette = $("palette"), pInput = $("paletteInput");
  function renderPalette() {
    const q = pInput.value.trim().toLowerCase();
    const actions = [
      ...SECTIONS.map(([id, label]) => ({ label, note: "Section", id, run: () => show(id) })),
      { label: mode === "demo" ? "See your live data" : "Back to demo data", note: "View", id: "overview", run: () => { mode = mode === "demo" ? "live" : "demo"; renderAll(); } },
      { label: "Export orders to CSV", note: "Action", id: "orders", run: exportCsv },
      { label: "Edit setup", note: "Action", id: "settings", run: () => { location.href = "/onboarding"; } }
    ].filter((a) => !q || a.label.toLowerCase().includes(q));
    $("paletteList").replaceChildren(...actions.map((a, i) => {
      const b = el("button", i === 0 ? "first" : ""); b.type = "button";
      b.append(icon(a.id), el("span", "", a.label), el("small", "", a.note));
      b.addEventListener("click", () => { palette.close(); a.run(); });
      return b;
    }));
    return actions;
  }
  const openPalette = () => { pInput.value = ""; renderPalette(); palette.showModal(); pInput.focus(); };
  $("cmdOpen").addEventListener("click", openPalette);
  pInput.addEventListener("input", renderPalette);
  pInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { const a = renderPalette()[0]; if (a) { palette.close(); a.run(); } } });
  addEventListener("keydown", (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPalette(); } });

  renderAll();
  show(location.hash.slice(1) || "overview", false);
  addEventListener("hashchange", () => show(location.hash.slice(1), false));
  window.__dashboard = { data: d, hasSetup, show, get mode() { return mode; }, get range() { return range; },
    setMode: (m) => { mode = m; renderAll(); }, sample: SAMPLE };
})();
