
/* =====================================================================
   HOW IT WORKS — scroll position drives everything here, never timers.
   A step is active while it straddles the middle of the viewport. The
   stage shows the scene of the last step that has reached the middle.
   Classic script on purpose: it must work even if the 3D module fails.
   ===================================================================== */
(() => {
  "use strict";
  const section = document.getElementById("how");
  if (!section) return;
  const root = document.documentElement;
  const steps = [...section.querySelectorAll(".step")];
  const nums = steps.map((s) => s.querySelector(".step-num"));
  const scenes = [...section.querySelectorAll(".how-stage .scene")];
  const col = section.querySelector(".how-steps");
  const rail = section.querySelector(".rail");
  const fill = section.querySelector(".rail-fill");
  // per-step copies of the stage scenes (shown on mobile and with reduced motion)
  const own = steps.map((st, i) => {
    const c = scenes[i].cloneNode(true);
    c.classList.remove("on");
    st.querySelector(".step-vis").appendChild(c);
    return c;
  });
  const all = [...scenes, ...own];
  const ROW_STEP = 0.12;          // step-3 local progress per ticket line
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  let raf = 0, state = "";

  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const setRows = (n) => all.forEach((sc) => sc.querySelectorAll(".t-row").forEach((r, i) => r.classList.toggle("on", i < n)));
  const setBubble = (which) => all.forEach((sc) => sc.querySelectorAll(".bub").forEach((b) => b.classList.toggle("live", b.dataset.b === which)));

  function update() {
    raf = 0;
    const mid = innerHeight / 2;
    let act = -1, reached = 0, local = 0;
    steps.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      if (r.top <= mid) {
        reached = i;
        if (r.bottom > mid) { act = i; local = (mid - r.top) / r.height; }
      }
    });
    steps.forEach((s, i) => s.classList.toggle("is-active", i === act));
    own.forEach((c, i) => c.classList.toggle("on", i === act));
    scenes.forEach((c, i) => c.classList.toggle("on", i === reached));

    // progress rule: from the centre of chip 01 to the centre of chip 04
    const base = col.getBoundingClientRect().top;
    const a = nums[0].getBoundingClientRect(), b = nums[nums.length - 1].getBoundingClientRect();
    const c0 = a.top + a.height / 2, c1 = b.top + b.height / 2;
    rail.style.top = `${c0 - base}px`;
    rail.style.height = `${c1 - c0}px`;
    fill.style.transform = `scaleY(${clamp01((mid - c0) / (c1 - c0)).toFixed(4)})`;

    // scene-local states, all reversible
    setRows(reached > 2 ? 4 : reached < 2 ? 0 : Math.min(4, 1 + Math.floor(local / ROW_STEP)));
    setBubble(reached > 1 || (act === 1 && local >= 0.5) ? "es" : "en");
    section.dataset.active = act + 1;   // 0 = none; handy for testing
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };

  function setMode() {
    const mode = mq.matches ? "static" : "live";
    if (mode === state) return;
    state = mode;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (mode === "static") {
      root.classList.remove("how-on"); root.classList.add("how-static");
      steps.forEach((s) => s.classList.remove("is-active"));
      all.forEach((c) => c.classList.add("on"));
      setRows(4); setBubble(null);
      section.dataset.active = "";
    } else {
      root.classList.add("how-on"); root.classList.remove("how-static");
      update();
    }
  }
  addEventListener("scroll", () => { if (state === "live") schedule(); }, { passive: true });
  addEventListener("resize", () => { if (state === "live") schedule(); });
  document.fonts?.ready.then(() => { if (state === "live") schedule(); });
  mq.addEventListener("change", setMode);
  setMode();
})();

;

/* =====================================================================
   DEMO — search a small sample index, personalise the greeting, and
   step through a three-line sample call with Marco or Sofia.
   No audio and no speech synthesis: play animates the chosen voice's
   waveform and highlights the transcript line by line.
   Classic script on purpose: it must work even if the 3D module fails.
   ===================================================================== */
(() => {
  "use strict";
  const section = document.getElementById("demo");
  if (!section) return;
  const SAMPLES = [
    { name: "Tony's Pizzeria", city: "Austin, TX" },
    { name: "Mama Pizza", city: "Los Angeles, CA" },
    { name: "Golden Crust Pizza", city: "Denver, CO" },
    { name: "Nonna's Trattoria", city: "Chicago, IL" },
  ];
  const PLAY_MS = 2600;                                   // one play: waveform runs this long
  const NO_MATCH = "Not in the sample list yet. Book a demo and we will set yours up.";
  const greet = (name, who) => `Thanks for calling ${name}, this is ${who}. How can I help you today?`;
  const q = (s) => `“${s}”`;

  const input = document.getElementById("dInput");
  const list = document.getElementById("dResults");
  const status = document.getElementById("dStatus");
  const greeting = document.getElementById("dGreeting");
  const script = document.getElementById("dScript");
  const lines = [...script.querySelectorAll(".d-line")];
  const firstLine = script.querySelector('[data-line="0"]');
  const aiLabels = [...script.querySelectorAll('[data-who="ai"]')];
  const voices = [...section.querySelectorAll(".voice")];
  const mq = matchMedia("(prefers-reduced-motion: reduce)");

  let selected = SAMPLES[0];                              // default example
  let voice = "Marco";
  let timers = [];
  let quiet = false;

  /* ---- waveform bars: a fixed, voice-specific profile (Sofia lighter and quicker) ---- */
  const BARS = 26;
  voices.forEach((v) => {
    const wave = v.querySelector(".v-wave");
    const soft = v.dataset.voice === "Sofia";
    for (let i = 0; i < BARS; i++) {
      const x = i / (BARS - 1);
      const env = Math.sin(Math.PI * (0.08 + 0.84 * x));
      const h = 0.22 + 0.74 * env * (0.55 + 0.45 * Math.abs(Math.sin(i * (soft ? 2.3 : 1.7) + (soft ? 0.9 : 0.2))));
      const bar = document.createElement("i");
      bar.style.setProperty("--h", h.toFixed(3));
      bar.style.setProperty("--d", `${(soft ? 0.32 : 0.44) + 0.18 * Math.abs(Math.sin(i * 3.1))}s`);
      bar.style.setProperty("--dl", `${-(i * 0.07).toFixed(2)}s`);
      wave.appendChild(bar);
    }
  });

  /* ---- selection ---- */
  function render(fresh) {
    greeting.textContent = q(greet(selected.name, voice));
    firstLine.textContent = q(greet(selected.name, voice));
    aiLabels.forEach((l) => (l.textContent = `AloChef · ${voice}`));
    if (fresh && !mq.matches) {                           // lines arrive one at a time, like a call unfolding
      script.classList.remove("is-fresh");
      void script.offsetWidth;
      script.classList.add("is-fresh");
    }
  }
  function choose(r) {
    stop();
    selected = r;
    input.value = r.name;
    closeList();
    status.textContent = `${r.name} selected. The greeting and transcript now use this name.`;
    render(true);
    quiet = true; input.focus(); quiet = false;           // keep focus without reopening the list
  }

  /* ---- search ---- */
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "");
  function matches(text) {
    const t = norm(text.trim());
    if (!t) return SAMPLES;
    return SAMPLES.filter((r) => norm(`${r.name} ${r.city}`).includes(t));
  }
  function openList(rows) {
    list.replaceChildren();
    if (!rows.length) {
      const li = document.createElement("li");
      li.className = "d-empty";
      li.textContent = NO_MATCH;
      list.appendChild(li);
      status.textContent = NO_MATCH;
    } else {
      rows.forEach((r) => {
        const li = document.createElement("li");
        const b = document.createElement("button");
        b.type = "button";
        b.innerHTML = `<span class="r-name"></span><span class="r-city"></span>`;
        b.querySelector(".r-name").textContent = r.name;
        b.querySelector(".r-city").textContent = r.city;
        b.setAttribute("aria-label", `${r.name}, ${r.city}`);
        if (r === selected) b.setAttribute("aria-current", "true");
        b.addEventListener("click", () => choose(r));
        li.appendChild(b);
        list.appendChild(li);
      });
      status.textContent = `${rows.length} sample ${rows.length === 1 ? "restaurant" : "restaurants"} found.`;
    }
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    window.__silk?.refreshMasks?.();
  }
  function closeList() {
    if (list.hidden) return;
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    window.__silk?.refreshMasks?.();
  }
  const resultButtons = () => [...list.querySelectorAll("button")];

  input.addEventListener("input", () => openList(matches(input.value)));
  input.addEventListener("focus", () => { if (quiet) return; if (input.value === selected.name || !input.value) openList(matches(input.value === selected.name ? "" : input.value)); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { const b = resultButtons()[0]; if (b) { e.preventDefault(); b.focus(); } }
    else if (e.key === "Enter") { const rows = matches(input.value); if (rows.length && input.value.trim()) { e.preventDefault(); choose(rows[0]); } }
    else if (e.key === "Escape") closeList();
  });
  list.addEventListener("keydown", (e) => {
    const bs = resultButtons(), i = bs.indexOf(document.activeElement);
    if (i < 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); bs[Math.min(bs.length - 1, i + 1)].focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); (i === 0 ? input : bs[i - 1]).focus(); }
    else if (e.key === "Escape") { closeList(); input.focus(); }
  });
  document.addEventListener("pointerdown", (e) => { if (!e.target.closest("#dSearch")) closeList(); });
  document.getElementById("dSearch").addEventListener("focusout", (e) => {
    if (!e.relatedTarget || !e.relatedTarget.closest("#dSearch")) closeList();
  });

  /* ---- voices + play ---- */
  function setVoice(name) {
    voice = name;
    voices.forEach((v) => {
      const on = v.dataset.voice === name;
      v.classList.toggle("is-active", on);
      v.querySelector(".v-select").setAttribute("aria-pressed", String(on));
    });
    aiLabels.forEach((l) => (l.textContent = `AloChef · ${voice}`));
    greeting.textContent = q(greet(selected.name, voice));
    firstLine.textContent = q(greet(selected.name, voice));
  }
  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    voices.forEach((v) => v.classList.remove("is-playing"));
    voices.forEach((v) => v.querySelector(".v-play").setAttribute("aria-label", `Play the sample call with ${v.dataset.voice}`));
    script.classList.remove("is-stepping");
    lines.forEach((l) => l.classList.remove("is-current", "is-done"));
    section.dataset.playing = "";
  }
  function step(i) {
    lines.forEach((l, j) => { l.classList.toggle("is-current", j === i); l.classList.toggle("is-done", j < i); });
    section.dataset.line = i + 1;                          // handy for testing
  }
  function play(name) {
    stop();
    setVoice(name);
    script.classList.remove("is-fresh");
    const v = voices.find((x) => x.dataset.voice === name);
    v.classList.add("is-playing");                         // waveform animates (static under reduced motion)
    v.querySelector(".v-play").setAttribute("aria-label", `Stop the sample call with ${name}`);
    script.classList.add("is-stepping");
    section.dataset.playing = name;
    const per = PLAY_MS / lines.length;
    lines.forEach((_, i) => timers.push(setTimeout(() => step(i), i * per)));
    timers.push(setTimeout(() => { stop(); section.dataset.line = ""; }, PLAY_MS));
  }
  voices.forEach((v) => {
    v.querySelector(".v-play").addEventListener("click", () => {
      if (v.classList.contains("is-playing")) stop();
      else play(v.dataset.voice);
    });
    v.querySelector(".v-select").addEventListener("click", () => {
      if (voice === v.dataset.voice) return;
      stop();
      setVoice(v.dataset.voice);
      render(true);
    });
  });

  /* reduced motion: waveform static, stepping unchanged */
  const setMotion = () => section.classList.toggle("demo-static", mq.matches);
  mq.addEventListener("change", setMotion);
  setMotion();
  render(false);
  window.__demo = { state: () => ({ selected: selected.name, voice, playing: section.dataset.playing || null, line: Number(section.dataset.line) || 0 }) };
})();

;

"use strict";
let reduced =matchMedia("(prefers-reduced-motion: reduce)").matches;
/* =====================================================================
   INTERACTIVE PHONE — a scripted order call that plays line by line.
   Everything is driven by one playback clock (pos, in ms) that only
   advances while playing, so pause/resume and the timer stay in sync.
   No audio: the voice switch is visual only.
   ===================================================================== */
const CALL = {
  startDelay: 600,      // ms before the first line
  msPerChar: 46,        // speech-like pacing: duration grows with line length
  minLine: 900,
  gap: 650,             // pause between lines
  orderDelay: 450,      // after the last line lands
  endDelay: 700,        // after the order card appears
  bars: 30,
  voices: { Marco: { speed: 0.78, height: 0.68 }, Sofia: { speed: 1.22, height: 1.0 } },
  text: {
    en: {
      idle: "Tap play to hear a call", caller: "Caller", lang: "Language", voice: "Voice", answering: "answering",
      items: [["Large Pepperoni Pizza", "$18.99"], ["Garlic Knots", "$5.49"], ["2-Liter Coke", "$3.49"]],
      total: "Total", captured: "Order captured", play: "Play call", pause: "Pause call", replay: "Replay call",
      lines: [
        ["c", "Hi, can I get a large pepperoni pizza and an order of garlic knots?"],
        ["a", "Of course. One large pepperoni pizza and garlic knots. Anything to drink with that?"],
        ["c", "A 2-liter Coke, please."],
        ["a", "Got it. Large pepperoni, garlic knots and a 2-liter Coke. That's $27.97. It'll be ready in about 20 minutes for pickup. Can I get a name for the order?"],
        ["c", "It's Daniel."],
        ["a", "Thanks, Daniel. Your order is confirmed and sent to the restaurant."],
      ],
    },
    es: {
      idle: "Toca play para escuchar una llamada", caller: "Cliente", lang: "Idioma", voice: "Voz", answering: "contestando",
      items: [["Pizza grande de pepperoni", "$18.99"], ["Nudos de ajo", "$5.49"], ["Coca-Cola de 2 litros", "$3.49"]],
      total: "Total", captured: "Orden capturada", play: "Reproducir llamada", pause: "Pausar llamada", replay: "Repetir llamada",
      lines: [
        ["c", "Hola, ¿puedo pedir una pizza grande de pepperoni y una orden de nudos de ajo?"],
        ["a", "Claro. Una pizza grande de pepperoni y nudos de ajo. ¿Algo de tomar con eso?"],
        ["c", "Una Coca-Cola de 2 litros, por favor."],
        ["a", "Perfecto. Pizza grande de pepperoni, nudos de ajo y una Coca-Cola de 2 litros. Son $27.97. Estará lista en unos 20 minutos para recoger. ¿Me da un nombre para la orden?"],
        ["c", "Soy Daniel."],
        ["a", "Gracias, Daniel. Su orden está confirmada y enviada a la cocina."],
      ],
    },
  },
};

const card = document.getElementById("callCard");
const phone = (() => {
  const convo = document.getElementById("convo");
  const timerEl = document.getElementById("callTimer");
  const playBtn = document.getElementById("playBtn");
  const clockEl = document.getElementById("phClock");
  const waveEl = document.getElementById("wave");
  const liveEl = document.getElementById("liveText");
  const bars = Array.from({ length: CALL.bars }, () => waveEl.appendChild(document.createElement("i")));
  const langBtns = [...card.querySelectorAll("[data-lang]")];
  const voiceBtns = [...card.querySelectorAll("[data-voice]")];

  const st = { lang: "en", voice: "Marco", status: "idle", pos: 0, plan: null, shown: -1, msgs: [], order: false, amp: 0, phase: 0, last: 0, raf: 0 };

  function makePlan(lang) {
    let t = CALL.startDelay;
    const lines = CALL.text[lang].lines.map(([who, text]) => {
      const dur = Math.max(CALL.minLine, text.length * CALL.msPerChar);
      const l = { who, text, start: t, end: t + dur };
      t = l.end + CALL.gap;
      return l;
    });
    const last = lines[lines.length - 1].end;
    return { lines, orderAt: last + CALL.orderDelay, endAt: last + CALL.orderDelay + CALL.endDelay };
  }

  const fmt = (ms) => { const s = Math.floor(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
  // status line next to the lime dot follows the selected voice and language
  const syncLive = () => { liveEl.textContent = `${st.voice} ${CALL.text[st.lang].answering}`; };
  const whoLabel = (l) => (l.who === "a" ? `AloChef · ${st.voice}` : CALL.text[st.lang].caller);

  function setStatus(s) {
    st.status = s;
    card.dataset.status = s;
    const T = CALL.text[st.lang];
    playBtn.setAttribute("aria-label", s === "playing" ? T.pause : s === "ended" ? T.replay : T.play);
  }

  function clearConvo() {
    convo.replaceChildren();
    st.msgs = []; st.shown = -1; st.order = false;
  }
  function showIdle() {
    clearConvo();
    const p = document.createElement("p");
    p.className = "idle"; p.textContent = CALL.text[st.lang].idle;
    convo.appendChild(p);
  }

  function addLine(l) {
    if (st.shown === -1) convo.replaceChildren();
    const m = document.createElement("div");
    m.className = `msg ${l.who === "a" ? "ai" : "caller"}`;
    const who = document.createElement("span");
    who.className = "who"; who.textContent = whoLabel(l);
    const b = document.createElement("p");
    b.className = "bubble";
    const words = l.text.split(" ").map((w, i, arr) => {
      const span = document.createElement("span");
      span.className = "w"; span.textContent = w + (i < arr.length - 1 ? " " : "");
      b.appendChild(span);
      return span;
    });
    m.append(who, b);
    convo.appendChild(m);
    st.msgs.push({ line: l, who, words, on: 0 });
  }

  function addOrder() {
    const T = CALL.text[st.lang];
    const o = document.createElement("div");
    o.className = "order";
    const row = (a, b, cls = "") => `<div class="order-row ${cls}"><span>${a}</span><span>${b}</span></div>`;
    o.innerHTML = T.items.map(([n, p]) => row(n, p)).join("") + row(T.total, "$27.97", "total") +
      `<span class="chip"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5.5 12.5 4 4 9-9.5" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>${T.captured}</span>`;
    convo.appendChild(o);
    st.order = true;
  }

  function scrollConvo() {
    convo.scrollTo({ top: convo.scrollHeight, behavior: reduced || convo.classList.contains("static") ? "auto" : "smooth" });
  }

  // Bring the DOM in line with the playback clock.
  function sync() {
    const { lines, orderAt, endAt } = st.plan;
    let grew = false, speaking = false;
    for (let i = st.shown + 1; i < lines.length && lines[i].start <= st.pos; i++) { addLine(lines[i]); st.shown = i; grew = true; }
    for (const m of st.msgs) {
      const { start, end } = m.line;
      if (m.on === m.words.length) continue;
      const k = reduced ? 1 : Math.min(1, (st.pos - start) / ((end - start) * 0.9));
      const target = Math.max(1, Math.ceil(k * m.words.length));
      while (m.on < target) { m.words[m.on++].classList.add("on"); grew = true; }
    }
    const cur = lines[st.shown];
    if (cur && cur.who === "a" && st.pos < cur.end) speaking = true;
    if (!st.order && st.pos >= orderAt) { addOrder(); grew = true; }
    if (grew) scrollConvo();
    timerEl.textContent = fmt(st.pos);
    return speaking;
  }

  function drawWave(speaking, dt) {
    const v = CALL.voices[st.voice];
    if (reduced) {
      bars.forEach((b, i) => {
        const x = i / (CALL.bars - 1);
        const h = speaking ? 0.12 + 0.75 * v.height * Math.sin(x * Math.PI) * (0.45 + 0.55 * Math.abs(Math.sin(i * 1.7))) : 0.07;
        b.style.transform = `scaleY(${h.toFixed(3)})`;
      });
      return;
    }
    st.amp += ((speaking ? 1 : 0) - st.amp) * Math.min(1, dt / 120);
    st.phase += (dt / 1000) * v.speed;
    const k = st.phase;
    const env = 0.4 + 0.6 * Math.max(0, Math.sin(k * 5.2) * 0.6 + Math.sin(k * 11.3 + 1.2) * 0.4);
    bars.forEach((b, i) => {
      const x = i / (CALL.bars - 1);
      const shape = Math.sin(x * Math.PI);
      const n = 0.5 + 0.5 * Math.sin(k * 19 + i * 0.9) * Math.sin(k * 7.7 + i * 0.37);
      b.style.transform = `scaleY(${(0.07 + 0.9 * v.height * n * env * shape * st.amp).toFixed(3)})`;
    });
  }

  function loop(now) {
    const dt = Math.min(500, Math.max(0, now - st.last)); // slow frames keep real time; tab return is reset below
    st.last = now;
    if (st.status === "playing") {
      st.pos += dt;
      const speaking = sync();
      drawWave(speaking, dt);
      if (st.pos >= st.plan.endAt) { st.pos = st.plan.endAt; timerEl.textContent = fmt(st.pos); setStatus("ended"); }
    } else {
      drawWave(false, dt);
    }
    // keep animating while playing, or until the bars have settled flat after a pause
    if (st.status === "playing" || (!reduced && st.amp > 0.01)) st.raf = requestAnimationFrame(loop);
    else { st.raf = 0; if (!reduced) { st.amp = 0; drawWave(false, 16); } }
  }
  function kick() { if (!st.raf) { st.last = performance.now(); st.raf = requestAnimationFrame(loop); } }

  function restart() {
    clearConvo();
    convo.classList.remove("static");
    st.plan = makePlan(st.lang);
    st.pos = 0;
    timerEl.textContent = fmt(0);
    setStatus("playing");
    kick();
  }
  function toggle() {
    if (st.status === "playing") { setStatus("paused"); kick(); }
    else if (st.status === "paused") { setStatus("playing"); kick(); }
    else restart(); // idle or ended
  }

  function setLang(lang) {
    if (lang === st.lang) return;
    st.lang = lang;
    const T = CALL.text[lang];
    langBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
    document.getElementById("capLang").textContent = T.lang;
    document.getElementById("capVoice").textContent = T.voice;
    syncLive();
    if (st.status === "idle") { showIdle(); setStatus("idle"); }
    else if (st.status === "ended") {
      // show the finished call in the new language, no replay of the motion
      clearConvo(); convo.classList.add("static");
      st.plan = makePlan(lang); st.pos = st.plan.endAt; sync(); setStatus("ended");
    } else restart(); // mid-call: start over in the new language, timer reset
  }
  function setVoice(name) {
    if (name === st.voice) return;
    st.voice = name;
    voiceBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.voice === name)));
    syncLive();
    st.msgs.forEach((m) => { if (m.line.who === "a") m.who.textContent = whoLabel(m.line); });
    if (reduced && st.status === "playing") drawWave(sync(), 0);
  }

  function tickClock() {
    const t = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[ap]\.?\s?m\.?$/i, "");
    if (clockEl.textContent !== t) clockEl.textContent = t;
  }

  // rAF stops in a hidden tab; restart the frame clock on return so the call does not jump ahead
  document.addEventListener("visibilitychange", () => { st.last = performance.now(); });
  playBtn.addEventListener("click", toggle);
  langBtns.forEach((b) => b.addEventListener("click", () => setLang(b.dataset.lang)));
  voiceBtns.forEach((b) => b.addEventListener("click", () => setVoice(b.dataset.voice)));
  tickClock();
  setInterval(tickClock, 10000);
  syncLive();
  drawWave(false, 16);

  return {
    restart, setLang, setVoice, toggle,
    state: () => ({ status: st.status, lang: st.lang, voice: st.voice, live: liveEl.textContent, timer: timerEl.textContent, lines: st.msgs.length, order: st.order }),
    onReducedChange() { drawWave(st.status === "playing" && sync(), 16); },
  };
})();
window.__phone = phone; // handy for testing from the console
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (e) => { reduced = e.matches; phone.onReducedChange(); });

;

/* =====================================================================
   CALCULATOR — what missed calls cost you.
   monthly = missed calls per day × share that order × average order × days open
   yearly  = monthly × 12
   Every number is the visitor's own input; nothing else goes in.
   Classic script on purpose: it must work even if the 3D module fails.
   ===================================================================== */
(() => {
  "use strict";
  const section = document.getElementById("calculator");
  if (!section) return;
  const TWEEN_MS = 350;
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  let still = mq.matches;

  const num = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const money = (n) => "$" + num.format(Math.round(n));
  const FIELDS = {
    calls:  { id: "cCalls",  fmt: (v) => num.format(v) },
    share:  { id: "cShare",  fmt: (v) => v + "%" },
    missed: { id: "cMissed", fmt: (v) => num.format(v) },
    avg:    { id: "cAvg",    fmt: (v) => money(v) },
    days:   { id: "cDays",   fmt: (v) => num.format(v) },
  };
  for (const k in FIELDS) {
    const f = FIELDS[k];
    f.input = document.getElementById(f.id);
    f.out = document.getElementById(f.id + "Out");
  }
  const monthlyEl = document.getElementById("cMonthly");
  const yearlyEl = document.getElementById("cYearly");
  const formulaEl = document.getElementById("cFormula");
  const statusEl = document.getElementById("cStatus");

  const val = (k) => Number(FIELDS[k].input.value);
  const compute = () => {
    const monthly = val("missed") * (val("share") / 100) * val("avg") * val("days");
    return { monthly, yearly: monthly * 12 };
  };

  let shown = compute().monthly, target = shown, from = shown, t0 = 0, raf = 0;
  const paint = (v) => { const t = money(v); if (monthlyEl.textContent !== t) monthlyEl.textContent = t; };
  const ease = (k) => 1 - Math.pow(1 - k, 3);           // cubic ease-out: no bounce, no overshoot
  function frame(now) {
    // rAF's timestamp is the frame start, which can be earlier than t0 when a slider moved mid-frame: clamp both ends
    const k = Math.min(1, Math.max(0, (now - t0) / TWEEN_MS));
    shown = from + (target - from) * ease(k);
    paint(shown);
    if (k < 1) raf = requestAnimationFrame(frame);
    else { raf = 0; shown = target; paint(target); }
  }
  function settle() { if (raf) cancelAnimationFrame(raf); raf = 0; shown = target; paint(target); }
  function tweenTo(v) {
    target = v;
    if (still || document.hidden) { settle(); return; }
    from = shown; t0 = performance.now();        // retarget from wherever the number is right now
    if (!raf) raf = requestAnimationFrame(frame);
  }

  let announce = 0;
  function render(animate) {
    for (const k in FIELDS) {
      const f = FIELDS[k], v = Number(f.input.value);
      const pct = ((v - f.input.min) / (f.input.max - f.input.min)) * 100;
      f.input.style.setProperty("--p", pct + "%");
      f.out.textContent = f.fmt(v);
      f.input.setAttribute("aria-valuetext", f.fmt(v));
    }
    const r = compute();
    yearlyEl.textContent = money(r.yearly);
    formulaEl.textContent = `${FIELDS.missed.fmt(val("missed"))} missed calls × ${val("share")}% × ${money(val("avg"))} × ${val("days")} days`;
    if (animate) tweenTo(r.monthly); else { target = r.monthly; settle(); }
    clearTimeout(announce);
    announce = setTimeout(() => { statusEl.textContent = `Estimated monthly loss ${money(r.monthly)}, ${money(r.yearly)} a year.`; }, 700);
  }

  // Missed calls can't exceed calls received: whichever slider moves pulls the other along.
  function onInput(e) {
    const calls = FIELDS.calls.input, missed = FIELDS.missed.input;
    if (e.target === missed && Number(missed.value) > Number(calls.value)) calls.value = missed.value;
    if (e.target === calls && Number(calls.value) < Number(missed.value)) missed.value = calls.value;
    render(true);
  }
  for (const k in FIELDS) FIELDS[k].input.addEventListener("input", onInput);
  document.getElementById("calcForm")?.addEventListener("submit", (e) => e.preventDefault()); // no inline handler: strict CSP
  document.addEventListener("visibilitychange", () => { if (document.hidden) settle(); });
  mq.addEventListener("change", (e) => { still = e.matches; if (still) settle(); });
  render(false);
  clearTimeout(announce);           // no announcement on page load, only after the visitor moves a slider

  window.__calc = {
    state: () => ({
      calls: val("calls"), share: val("share"), missed: val("missed"), avg: val("avg"), days: val("days"),
      monthly: compute().monthly, yearly: compute().yearly,
      monthlyText: monthlyEl.textContent, yearlyText: yearlyEl.textContent, tweening: !!raf,
    }),
    set(name, v) { const f = FIELDS[name]; if (!f) return; f.input.value = v; f.input.dispatchEvent(new Event("input", { bubbles: true })); },
  };
})();

;

(function(){
  const DATA=[["Pizzerias", "Friday, 6:42 PM", "The oven is full. The phone keeps ringing.", "Two large pepperonis, one with no onions, and garlic knots for pickup at seven thirty.", ["Half and half orders", "Pickup times", "Spanish calls"]], ["Mexican", "Taco Tuesday", "The line is out the door. Calls still get answered.", "Can I get twelve tacos, half chicken and half asada, with the salsa on the side?", ["Catering trays", "Modifiers", "English and Spanish"]], ["Fine dining", "Saturday service", "Quiet room. No phone ringing through dinner.", "We are celebrating an anniversary. Is there a quiet table for two at eight?", ["Reservations", "Occasions", "Allergy notes"]], ["Sushi", "The dinner rush", "Every roll, every change, read back clearly.", "Spicy tuna with no cucumber, salmon nigiri, and miso soup for pickup.", ["Menu detail", "Allergies", "Pickup orders"]], ["Burgers", "Lunch in twelve minutes", "Fast calls for a fast kitchen.", "Three cheeseburgers, one medium rare, fries on two, and no pickles anywhere.", ["Cook temps", "Group orders", "Text payment"]], ["Cafes and bakeries", "Morning line", "Preorders handled while the bar keeps moving.", "Can we reserve two dozen croissants for Friday morning at eight?", ["Preorders", "Catering", "Daily specials"]], ["Ghost kitchens", "Three brands, one kitchen", "Every brand answered in its own voice.", "I am calling the wing place. Are you still taking pickup orders?", ["Multiple menus", "Brand routing", "Late hours"]], ["Restaurant groups", "Every location", "One standard, store by store.", "Which location is closest to Sherman Oaks, and can I order there?", ["Location routing", "One setup", "Manager alerts"]]];
  const panel=document.getElementById('servePanel');
  const btns=[...document.querySelectorAll('[data-serve]')];
  let current=0;
  function pick(i){
    if(i===current && panel.dataset.ready) return; current=i; panel.dataset.ready='1';
    btns.forEach((b,j)=>b.setAttribute('aria-selected',String(i===j)));
    panel.classList.add('is-changing');
    setTimeout(()=>{
      document.getElementById('serveKicker').textContent=DATA[i][0]+' · '+DATA[i][1];
      document.getElementById('serveName').textContent=DATA[i][2];
      document.getElementById('serveCall').textContent='“'+DATA[i][3]+'”';
      document.getElementById('serveChips').innerHTML=DATA[i][4].map(c=>'<span>'+c+'</span>').join('');
      panel.classList.remove('is-changing');
    },170);
  }
  btns.forEach(b=>{ b.addEventListener('click',()=>pick(Number(b.dataset.serve))); b.addEventListener('mouseenter',()=>{ if(matchMedia('(hover:hover)').matches) pick(Number(b.dataset.serve)); }); });
  window.__serve={pick,state:()=>({current,name:DATA[current][0]})};

  const billBtns=[...document.querySelectorAll('[data-billing]')];
  function billing(mode){
    billBtns.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.billing===mode)));
    document.querySelectorAll('.p-amount[data-monthly]').forEach(el=>{
      const from=Number(el.textContent.replace(/[^0-9]/g,'')), to=Number(el.dataset[mode]), t0=performance.now();
      function step(t){ const k=Math.min(1,(t-t0)/420), e=1-Math.pow(1-k,3); el.textContent='$'+Math.round(from+(to-from)*e); if(k<1) requestAnimationFrame(step); }
      requestAnimationFrame(step);
      const note=el.closest('.p-card').querySelector('[data-billed]');
      note.textContent=mode==='annual' ? 'Billed yearly. You save 20%.' : '';
    });
    document.getElementById('billingNote').textContent=mode==='annual' ? 'Two months and change back in your pocket.' : 'Pay month to month.';
    window.__billing=mode;
  }
  billBtns.forEach(b=>b.addEventListener('click',()=>billing(b.dataset.billing)));
  window.__billing='monthly';

  // The hero call starts itself once, silently, so the product is alive before anyone hunts for play.
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window){
    const card=document.getElementById('callCard'); let started=false;
    new IntersectionObserver((es,o)=>{ if(es[0].isIntersecting && !started){ started=true; o.disconnect(); setTimeout(()=>{ if(window.__phone?.state().status==='idle') window.__phone.restart(); },650); } },{threshold:.35}).observe(card);
  }
})();

/* Customer band: it scrolls away with the page, and the fixed nav slides up
   with it so there is never an empty strip above the nav. */
(() => {
  const band = document.getElementById("b2cBand");
  if (!band) return;
  const root = document.body;
  let queued = false;
  const set = () => {
    queued = false;
    const h = band.offsetHeight;
    root.style.setProperty("--band-off", Math.max(0, h - window.scrollY) + "px");
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(set); } }, { passive: true });
  addEventListener("resize", set);
  set();
})();
