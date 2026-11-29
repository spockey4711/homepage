(function () {
  "use strict";

  var root = document.documentElement;
  var mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
    } catch (e) { return null; }
  }
  function fxOn() { return !root.classList.contains("fx-off") && !mqReduce.matches; }
  function pad(n, len) { return String(n).padStart(len, "0"); }

  /* ---------- Effekte an/aus ---------- */
  var fxBtn = document.querySelector("[data-fx]");
  function syncFx() { fxBtn.setAttribute("aria-pressed", String(!root.classList.contains("fx-off"))); }
  fxBtn.addEventListener("click", function () {
    root.classList.toggle("fx-off");
    store("ew-fx", root.classList.contains("fx-off") ? "off" : "on");
    syncFx();
  });
  syncFx();

  /* ---------- Ziffernanzeige ---------- */
  function drawDigits(el, value, len, prev) {
    var s = pad(value, len), o = prev == null ? s : pad(prev, len);
    el.textContent = "";
    for (var i = 0; i < s.length; i++) {
      var b = document.createElement("b");
      b.textContent = s[i];
      if (s[i] !== o[i]) b.className = "roll";
      el.appendChild(b);
    }
  }

  /* ---------- Besucherzähler: nur Anzeige, nichts wird gespeichert (§ 25 TDDDG) ---------- */
  var VISITORS = 4181;
  drawDigits(document.querySelector("[data-visitors] .digits"), VISITORS, 6);
  document.querySelector("[data-visitors-sr]").textContent = VISITORS + " Besuche";

  /* ---------- Trainingszähler ---------- */
  drawDigits(document.querySelector("[data-train]"), 187, 6);

  /* ---------- Kölner Uhrzeit ---------- */
  var clockEl = document.querySelector("[data-clock]");
  var partEl = document.querySelector("[data-daypart]");
  var fmt = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  var fmtDay = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", weekday: "short", day: "2-digit", month: "2-digit" });
  function tick() {
    var now = new Date();
    var t = fmt.format(now);
    clockEl.textContent = t;
    clockEl.setAttribute("datetime", now.toISOString());
    var h = parseInt(t.slice(0, 2), 10);
    var part = h < 5 ? "Nacht" : h < 11 ? "Morgen" : h < 14 ? "Mittag" : h < 18 ? "Nachmittag" : h < 22 ? "Abend" : "Nacht";
    partEl.textContent = fmtDay.format(now) + ", in Köln ist " + part + ".";
  }
  tick();
  setInterval(tick, 1000);

  /* ---------- Verzeichnis-Filter ---------- */
  var rows = Array.prototype.slice.call(document.querySelectorAll(".dir tbody tr[data-folder]"));
  var countEl = document.querySelector("[data-count]");
  var filters = document.querySelectorAll("[data-filter]");
  function applyFilter(f) {
    var n = 0;
    rows.forEach(function (r) {
      var show = f === "alle" || r.dataset.folder === f;
      r.hidden = !show;
      if (show) n++;
    });
    filters.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.filter === f)); });
    countEl.textContent = ", " + n + (n === 1 ? " Eintrag" : " Einträge");
  }
  filters.forEach(function (b) { b.addEventListener("click", function () { applyFilter(b.dataset.filter); }); });
  applyFilter("alle");

  /* ---------- Gästebuch (Attrappe, lokal) ---------- */
  var form = document.querySelector("[data-gb]");
  var list = document.querySelector("[data-gb-list]");
  var status = document.querySelector("[data-gb-status]");
  var fName = document.getElementById("gb-name"), fMsg = document.getElementById("gb-msg"), fHome = document.getElementById("gb-home");
  var entries = [];
  try { entries = JSON.parse(store("ew-gb") || "[]"); } catch (e) { entries = []; }
  function esc(s) { return s.replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function renderEntry(e, num, isNew) {
    var li = document.createElement("li");
    li.className = "gb-entry" + (isNew ? " is-new" : "");
    var who = esc(e.name);
    if (e.home && /^https?:\/\//i.test(e.home)) who = '<a href="' + esc(e.home) + '" rel="nofollow ugc">' + who + "</a>";
    li.innerHTML = '<p class="gb-entry__head"><b>Eintrag #' + num + "</b> von <b>" + who + '</b> <span class="muted">am ' + esc(e.date) + "</span></p><p></p>";
    li.lastChild.textContent = e.msg;
    list.insertBefore(li, list.firstChild);
  }
  entries.forEach(function (e, i) { renderEntry(e, i + 2, false); });
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var name = fName.value.trim(), msg = fMsg.value.trim(), home = fHome.value.trim();
    fName.setAttribute("aria-invalid", String(!name));
    fMsg.setAttribute("aria-invalid", String(!msg));
    if (!name || !msg) {
      status.className = "gb__status is-error";
      status.textContent = !name ? "Bitte einen Namen eintragen." : "Bitte etwas ins Gästebuch schreiben.";
      (!name ? fName : fMsg).focus();
      return;
    }
    var e = { name: name, msg: msg, home: home, date: new Intl.DateTimeFormat("de-DE").format(new Date()) };
    entries.push(e);
    store("ew-gb", JSON.stringify(entries.slice(-20)));
    renderEntry(e, entries.length + 1, true);
    form.reset();
    status.className = "gb__status";
    status.textContent = "Eingetragen, nur in deinem Browser. Danke!";
  });
  form.addEventListener("reset", function () {
    fName.removeAttribute("aria-invalid");
    fMsg.removeAttribute("aria-invalid");
    status.textContent = "";
  });

  /* ---------- Best viewed with ---------- */
  var bv = document.querySelector("[data-bestview]");
  var bvVal = document.querySelector("[data-bestview-val]");
  var safe = document.querySelector("[data-safe]");
  function browserName() {
    var ua = navigator.userAgent;
    if (/Edg\//.test(ua)) return "Edge";
    if (/Firefox\//.test(ua)) return "Firefox";
    if (/Chrome\//.test(ua)) return "Chrome";
    if (/Safari\//.test(ua)) return "Safari";
    return "deinem Browser";
  }
  function bvText() { bvVal.textContent = browserName() + " bei " + window.innerWidth + " x " + window.innerHeight; }
  bvText();
  window.addEventListener("resize", bvText);
  bv.addEventListener("click", function () {
    var show = safe.hidden;
    safe.hidden = !show;
    bv.setAttribute("aria-pressed", String(show));
  });
  bv.setAttribute("aria-pressed", "false");
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !safe.hidden) { safe.hidden = true; bv.setAttribute("aria-pressed", "false"); }
  });

  /* ---------- MIDI-Knopf: kleine Melodie per Web Audio ---------- */
  var midiBtn = document.querySelector("[data-midi-play]");
  var midiLabel = document.querySelector("[data-midi-label]");
  var midiProg = document.querySelector("[data-midi-progress]");
  var midiTime = document.querySelector("[data-midi-time]");
  var BPM = 132, Q = 60 / BPM;
  // [MIDI-Note, Länge in Achteln]; 0 = Pause
  var LEAD = [
    [72,1],[76,1],[79,2],[76,1],[79,1],[84,2], [83,1],[79,1],[76,2],[74,2],[0,2],
    [72,1],[74,1],[76,2],[77,1],[76,1],[74,2], [71,1],[74,1],[79,2],[0,2],[0,2],
    [72,1],[76,1],[79,2],[81,1],[79,1],[84,2], [86,1],[84,1],[83,1],[81,1],[79,4],
    [77,1],[76,1],[74,2],[79,2],[71,2], [72,6],[0,2]
  ];
  var BASS = [48,48,55,55, 45,45,52,52, 41,41,48,48, 43,43,50,50, 48,48,55,55, 45,45,52,52, 41,41,43,43, 48,48,48,0];
  var ctx = null, master = null, playing = false, startT = 0, total = 0, raf = 0, stopTimer = 0;
  function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function note(type, n, t, d, vol) {
    if (!n) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = hz(n);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.setValueAtTime(vol, t + d * 0.7);
    g.gain.linearRampToValueAtTime(0, t + d * 0.95);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + d);
  }
  function fmtT(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + pad(s % 60, 2); }
  total = LEAD.reduce(function (a, x) { return a + x[1]; }, 0) * Q / 2;
  midiTime.textContent = "0:00 / " + fmtT(total);
  function frame() {
    var el = ctx.currentTime - startT;
    midiProg.style.width = Math.min(100, (el / total) * 100) + "%";
    midiTime.textContent = fmtT(el) + " / " + fmtT(total);
    if (playing) raf = requestAnimationFrame(frame);
  }
  function stopMidi() {
    playing = false;
    cancelAnimationFrame(raf); clearTimeout(stopTimer);
    if (master) { master.gain.setTargetAtTime(0, ctx.currentTime, 0.03); master = null; }
    midiBtn.setAttribute("aria-pressed", "false");
    midiLabel.textContent = "Abspielen";
    midiProg.style.width = "0%";
    midiTime.textContent = "0:00 / " + fmtT(total);
  }
  function playMidi() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { midiLabel.textContent = "Kein Ton hier"; return; }
    if (!ctx) ctx = new AC();
    ctx.resume();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
    startT = ctx.currentTime + 0.05;
    var t = startT;
    LEAD.forEach(function (x) { var d = x[1] * Q / 2; note("square", x[0], t, d, 0.35); t += d; });
    BASS.forEach(function (n, i) { note("triangle", n, startT + i * Q, Q, 0.9); });
    playing = true;
    midiBtn.setAttribute("aria-pressed", "true");
    midiLabel.textContent = "Stopp";
    raf = requestAnimationFrame(frame);
    stopTimer = setTimeout(stopMidi, (total + 0.3) * 1000);
  }
  midiBtn.addEventListener("click", function () { playing ? stopMidi() : playMidi(); });

  /* ---------- Webring ---------- */
  var RING = [
    { name: "Fuelivo", href: "https://fuelivo.de", cls: "b88--fuelivo", html: '<span class="b88__l">FU</span><span class="b88__r">Fuelivo</span>' },
    { name: "Hockey-Videoanalyse", href: "https://github.com/spockey4711/hockey-video-analysis", cls: "b88--hockey", html: "<span>Hockey<br>Analyse</span>" },
    { name: "DevBlueprint", href: "https://github.com/spockey4711/DevBlueprint", cls: "b88--dev", html: "<span>Dev<br>Blueprint</span>" },
    { name: "micro-pad", href: "#arbeit", cls: "b88--pad", html: '<span class="b88__keys"><i></i><i></i><i></i></span><span>micro-pad</span>' },
    { name: "Loreverge", href: "https://loreverge.yannikwuenker.de", cls: "b88--lore", html: "<span>Loreverge</span>" },
    { name: "Musikarchiv", href: "https://music.yannikwuenker.de/app/", cls: "b88--music", html: '<span class="b88__l">&#9834;</span><span class="b88__r">Musik<br>archiv</span>' },
    { name: "Aurelian", href: "https://aurelian.yannikwuenker.de", cls: "b88--stack b88--swift", html: "<span>Aurelian</span>" },
    { name: "kicktipp-wm2026", href: "#verzeichnis", cls: "b88--stack b88--pg", html: "<span>Kicktipp<br>WM 2026</span>" },
    { name: "zimmer-3d", href: "#verzeichnis", cls: "b88--dev", html: "<span>Zimmer<br>3D</span>" }
  ];
  var ringIdx = 0, seen = { 0: true }, secretShown = false;
  var ringLink = document.querySelector("[data-ring-link]");
  var ringBadge = document.querySelector("[data-ring-badge]");
  var ringName = document.querySelector("[data-ring-name]");
  var ringPos = document.querySelector("[data-ring-pos]");
  var ringHint = document.querySelector("[data-ring-hint]");
  var secret = document.querySelector("[data-secret]");
  function seenCount() { return Object.keys(seen).length; }
  function renderRing() {
    var s = RING[ringIdx];
    ringLink.href = s.href;
    ringLink.setAttribute("aria-label", s.name + " besuchen");
    ringBadge.className = "b88 " + s.cls;
    ringBadge.innerHTML = s.html;
    ringName.textContent = s.name;
    ringPos.textContent = "Station " + (ringIdx + 1) + " von " + RING.length;
    var n = seenCount();
    if (n < RING.length) {
      ringHint.textContent = n + " von " + RING.length + " Stationen gesehen.";
    } else {
      ringHint.innerHTML = 'Alle 9 gesehen. <a href="#" data-secret-open>Station 10 öffnen</a>';
    }
  }
  function go(i) {
    ringIdx = (i + RING.length) % RING.length;
    seen[ringIdx] = true;
    renderRing();
    if (seenCount() === RING.length && !secretShown) {
      secretShown = true;
      ringHint.querySelector("[data-secret-open]").focus();
    }
  }
  document.querySelectorAll("[data-ring-step]").forEach(function (b) {
    b.addEventListener("click", function () { go(ringIdx + parseInt(b.dataset.ringStep, 10)); });
  });
  document.querySelector("[data-ring-random]").addEventListener("click", function () {
    var unseen = RING.map(function (_, i) { return i; }).filter(function (i) { return !seen[i]; });
    var pool = unseen.length ? unseen : RING.map(function (_, i) { return i; }).filter(function (i) { return i !== ringIdx; });
    go(pool[Math.floor(Math.random() * pool.length)]);
  });
  ringHint.addEventListener("click", function (e) {
    if (e.target.closest("[data-secret-open]")) {
      e.preventDefault();
      if (secret.showModal) secret.showModal(); else secret.setAttribute("open", "");
    }
  });
  document.querySelector("[data-secret-close]").addEventListener("click", function () { secret.close(); });
  secret.addEventListener("click", function (e) { if (e.target === secret) secret.close(); });
  renderRing();

  /* ---------- Glitzer-Mausspur ---------- */
  var sparks = document.querySelector("[data-sparks]");
  var pool = [], k = 0, last = 0;
  for (var i = 0; i < 14; i++) { var sp = document.createElement("i"); sp.className = "spark"; sparks.appendChild(sp); pool.push(sp); }
  window.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse" || !fxOn()) return;
    if (e.timeStamp - last < 45) return;
    last = e.timeStamp;
    var s = pool[k++ % pool.length];
    s.style.left = e.clientX + (Math.random() - 0.5) * 10 + "px";
    s.style.top = e.clientY + 8 + "px";
    s.classList.remove("go"); void s.offsetWidth; s.classList.add("go");
  }, { passive: true });
})();

/* Im Browser-Fenster des OS (iframe): externe Links in einem neuen Tab öffnen,
   fremde Seiten lassen sich meist nicht einbetten. */
(function () {
  "use strict";
  if (window.top === window.self) return;
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.origin === location.origin) return;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  });
})();
