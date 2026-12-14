/* GRANDGRID — static app logic (vanilla JS). Works offline (local/AI) and
 * connects to the Next.js backend API for auth/online/leaderboard when served.
 */
(function () {
  "use strict";
  var CE = window.ChessEngine, KE = window.CheckersEngine;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var API_ON = location.protocol === "http:" || location.protocol === "https:";

  /* ---------- icons ---------- */
  var ICONS = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
    crown: '<path d="M2 18h20M4 18l-1-9 5 3 4-6 4 6 5-3-1 9z"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20Z"/>',
    play: '<path d="m6 4 14 8-14 8V4z"/>', cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    trophy: '<path d="M6 9a6 6 0 0 0 12 0V3H6v6Z"/><path d="M6 5H3a3 3 0 0 0 3 5M18 5h3a3 3 0 0 1-3 5M12 15v3M8 21h8M10 18h4"/>',
    undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>',
    flag: '<path d="M4 22V4a2 2 0 0 1 2-2h12l-3 5 3 5H6"/>',
    draw: '<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/>',
    flip: '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',
    vol: '<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a9 9 0 0 1 0 14"/>',
    volx: '<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="m22 9-6 6M16 9l6 6"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    first: '<path d="m17 18-6-6 6-6"/><path d="M7 6v12"/>', left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>', last: '<path d="m7 18 6-6-6-6"/><path d="M17 6v12"/>',
    key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
    shuffle: '<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.6-8.6c.8-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>'
  };
  function icon(name, cls) { return '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || "") + "</svg>"; }

  /* ---------- pieces (SVG) ---------- */
  function chessSVG(t, color) {
    var w = color === "w", fill = w ? "#FAF6EE" : "#1D2024", stroke = w ? "#1F1B16" : "#0A0B0D", det = w ? "#1F1B16" : "#E8E2D5";
    var filter = w ? "drop-shadow(0 2px 2px rgba(0,0,0,.38))" : "drop-shadow(0 2px 2px rgba(0,0,0,.45)) drop-shadow(0 0 1px rgba(226,232,240,.6))";
    var body = "";
    if (t === "p") body = '<path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.6"/>';
    else if (t === "r") body = '<g fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.6" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12z"/><path d="M14 29.5v-13h17v13H14z"/><path d="M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z"/><path d="M12 35.5h21M13 31.5h19M14 29.5h17M14 16.5h17M11 14h23" fill="none" stroke="' + det + '" stroke-width="1"/></g>';
    else if (t === "n") body = '<g fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.6" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"/><path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0z" fill="' + det + '" stroke="' + det + '"/><path d="M14.933 15.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z" fill="' + det + '" stroke="' + det + '"/></g>';
    else if (t === "b") body = '<g fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.6" stroke-linejoin="round"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" stroke="' + det + '" stroke-width="1.4"/></g>';
    else if (t === "q") body = '<g fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.6" stroke-linejoin="round"><circle cx="6" cy="12" r="2.2"/><circle cx="14" cy="9" r="2.2"/><circle cx="22.5" cy="8" r="2.2"/><circle cx="31" cy="9" r="2.2"/><circle cx="39" cy="12" r="2.2"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/><path d="M11 38.5a35 35 1 0 0 23 0M11 29a35 35 1 0 1 23 0M12.5 31.5h20" fill="none" stroke="' + det + '" stroke-width="1.2"/></g>';
    else body = '<g fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.6" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5" fill="none" stroke-width="1.8"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" fill="none" stroke="' + det + '" stroke-width="1.25"/></g>';
    return '<svg class="piece-svg" viewBox="0 0 45 45" style="filter:' + filter + '">' + body + "</svg>";
  }
  function discSVG(color, king, ghost) {
    var w = color === "w", rim = w ? "#B8A98E" : "#0B0D10", base = w ? "#F7F1E3" : "#22262C", inner = w ? "#EBE1CC" : "#171A1F", groove = w ? "#CBBBA0" : "#3A414C", hi = w ? "#FFFFFF" : "#4A5260", cf = w ? "#9F7928" : "#DFB968", cs = w ? "#6B4F14" : "#9F7928";
    var filter = w ? "drop-shadow(0 3px 3px rgba(0,0,0,.45))" : "drop-shadow(0 3px 3px rgba(0,0,0,.5)) drop-shadow(0 0 1px rgba(226,232,240,.55))";
    var crown = king ? '<g transform="translate(32,31)"><path d="M-11 6 L-13 -5 L-5.5 .5 L0 -8 L5.5 .5 L13 -5 L11 6 Z" fill="' + cf + '" stroke="' + cs + '" stroke-width="1.4" stroke-linejoin="round"/><rect x="-10.5" y="6" width="21" height="3" rx="1.2" fill="' + cf + '" stroke="' + cs + '" stroke-width="1.1"/></g>' : "";
    return '<svg class="piece-svg" viewBox="0 0 64 64" style="filter:' + filter + ';opacity:' + (ghost ? ".35" : "1") + '"><ellipse cx="32" cy="36" rx="25" ry="23" fill="' + rim + '"/><circle cx="32" cy="31" r="24.5" fill="' + base + '" stroke="' + rim + '" stroke-width="1.8"/><path d="M14 23 A20 20 0 0 1 50 23" fill="none" stroke="' + hi + '" stroke-width="1.6" opacity=".55"/><circle cx="32" cy="31" r="19" fill="' + inner + '" stroke="' + groove + '" stroke-width="1.4"/><circle cx="32" cy="31" r="13.5" fill="none" stroke="' + groove + '" stroke-width="1.1" opacity=".85"/>' + crown + "</svg>";
  }

  /* ---------- settings / theme ---------- */
  var THEMES = {
    walnut: { light: "#E6D5B8", dark: "#6F4E37", frame: "#3B281B", cl: "#6F4E37", cd: "#E6D5B8", label: "Yong'oq" },
    slate: { light: "#DCE3EA", dark: "#4A5D70", frame: "#1F2933", cl: "#4A5D70", cd: "#DCE3EA", label: "Slate" },
    emerald: { light: "#E8EBD5", dark: "#4F7A52", frame: "#223824", cl: "#4F7A52", cd: "#E8EBD5", label: "Zumrad" },
    obsidian: { light: "#D4D4D8", dark: "#3F3F46", frame: "#18181B", cl: "#3F3F46", cd: "#D4D4D8", label: "Obsidian" }
  };
  var settings = Object.assign({ theme: "dark", board: "walnut", coords: true, hints: true, sound: true, autoQ: false }, JSON.parse(localStorage.getItem("gg_static_settings") || "{}"));
  function saveSettings() { localStorage.setItem("gg_static_settings", JSON.stringify(settings)); }
  function applyTheme() {
    document.documentElement.classList.toggle("dark", settings.theme === "dark" || (settings.theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches));
    var t = THEMES[settings.board] || THEMES.walnut;
    var rs = document.documentElement.style;
    rs.setProperty("--sq-light", t.light); rs.setProperty("--sq-dark", t.dark); rs.setProperty("--frame", t.frame);
    $("#themeBtn").innerHTML = icon(document.documentElement.classList.contains("dark") ? "sun" : "moon");
  }

  /* ---------- sound ---------- */
  var actx = null;
  function beep(kind) {
    if (!settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var freqs = { move: [290], capture: [210, 340], check: [520, 660], end: [392, 523], error: [160] }[kind] || [290];
      freqs.forEach(function (f, i) {
        var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.06;
        o.type = "triangle"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(40, f * 0.55), t + 0.09);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.08, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
        o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.12);
      });
    } catch (e) {}
  }

  /* ---------- auth / api ---------- */
  var user = null;
  function api(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    opts.credentials = "include";
    return fetch(path, opts).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || "Xato (" + r.status + ")"); return d; }); });
  }
  function refreshUser() {
    if (!API_ON) return Promise.resolve();
    return api("/api/auth/me").then(function (d) { user = d.user; renderUser(); }).catch(function () {});
  }
  function renderUser() {
    var chip = $("#userChip"), btn = $("#authBtn");
    if (user) { chip.textContent = user.displayName; chip.classList.remove("hidden"); btn.innerHTML = icon("logout"); btn.title = "Chiqish"; }
    else { chip.classList.add("hidden"); btn.textContent = "Kirish"; btn.title = ""; }
  }
  function openAuth(mode) {
    $("#authModal").classList.remove("hidden");
    setAuthMode(mode || "login");
  }
  function setAuthMode(mode) {
    var reg = mode === "register";
    $("#tabLogin").classList.toggle("active", !reg); $("#tabRegister").classList.toggle("active", reg);
    $("#authUser").classList.toggle("hidden", !reg); $("#authEmail").classList.toggle("hidden", !reg);
    $("#authIdent").classList.toggle("hidden", reg);
    $("#authTitle").textContent = reg ? "Ro'yxatdan o'tish" : "Kirish";
    $("#authSubmit").textContent = reg ? "Yaratish" : "Kirish";
    $("#authErr").classList.add("hidden");
  }
  $("#authBtn").addEventListener("click", function () { if (user) { api("/api/auth/logout", { method: "POST" }).then(function () { user = null; renderUser(); }); } else openAuth("login"); });
  $("#authClose").addEventListener("click", function () { $("#authModal").classList.add("hidden"); });
  $("#tabLogin").addEventListener("click", function () { setAuthMode("login"); });
  $("#tabRegister").addEventListener("click", function () { setAuthMode("register"); });
  $("#authForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var reg = !$("#authUser").classList.contains("hidden");
    var p = reg
      ? api("/api/auth/register", { method: "POST", body: JSON.stringify({ username: $("#authUser").value, email: $("#authEmail").value, password: $("#authPass").value }) })
      : api("/api/auth/login", { method: "POST", body: JSON.stringify({ identifier: $("#authIdent").value, password: $("#authPass").value }) });
    p.then(function (d) { user = d.user; renderUser(); $("#authModal").classList.add("hidden"); }).catch(function (err) { $("#authErr").textContent = err.message; $("#authErr").classList.remove("hidden"); });
  });

  /* ---------- routing ---------- */
  function showPage(name) {
    $$(".page").forEach(function (p) { p.classList.toggle("hidden", p.dataset.page !== name); });
    $$("#navLinks button").forEach(function (b) { b.classList.toggle("active", b.dataset.nav === name); });
    $("#navLinks").classList.remove("open");
    if (name === "leaderboard") loadLeaderboard(lbType);
    if (name === "history") loadHistory();
    if (name === "online") loadRooms();
    if (name === "home") loadMetrics();
    window.scrollTo(0, 0);
  }
  document.addEventListener("click", function (e) {
    var nav = e.target.closest("[data-nav]");
    if (nav) showPage(nav.dataset.nav);
  });
  $("#menuBtn").innerHTML = icon("menu");
  $("#menuBtn").addEventListener("click", function () { $("#navLinks").classList.toggle("open"); });
  $("#themeBtn").addEventListener("click", function () { settings.theme = document.documentElement.classList.contains("dark") ? "light" : "dark"; saveSettings(); applyTheme(); });

  /* ---------- time controls ---------- */
  var TCS = [
    { id: "1+0", cat: "BULLET", sec: 60, inc: 0 }, { id: "2+1", cat: "BULLET", sec: 120, inc: 1 },
    { id: "3+0", cat: "BLITZ", sec: 180, inc: 0 }, { id: "3+2", cat: "BLITZ", sec: 180, inc: 2 },
    { id: "5+0", cat: "BLITZ", sec: 300, inc: 0 }, { id: "10+0", cat: "RAPID", sec: 600, inc: 0 },
    { id: "15+10", cat: "RAPID", sec: 900, inc: 10 }, { id: "30+0", cat: "CLASSICAL", sec: 1800, inc: 0 },
    { id: "∞", cat: "UNTIMED", sec: 0, inc: 0 }
  ];
  function tcLabel(tc) { return tc.cat === "UNTIMED" ? "Cheksiz" : tc.id + " " + tc.cat; }

  /* ---------- setup panels ---------- */
  function setupHTML(type) {
    return '<div class="panel">' +
      '<label class="lbl">Rejim</label><div class="row-3" data-setup="mode">' +
      '<button class="seg active" data-v="AI">' + icon("cpu") + " Kompyuter</button>" +
      '<button class="seg" data-v="LOCAL">' + icon("users") + " Lokal</button>" +
      '<button class="seg" data-v="ONLINE">' + icon("globe") + " Onlayn</button></div>" +
      '<div data-setup="aiOpts"><label class="lbl">Daraja</label><div class="row-3" data-setup="diff">' +
      '<button class="seg" data-v="EASY">Oson</button><button class="seg active" data-v="MEDIUM">O\'rta</button><button class="seg" data-v="HARD">Qiyin</button></div>' +
      '<label class="lbl">Rang</label><div class="row-3" data-setup="color">' +
      '<button class="seg active" data-v="w">Oq</button><button class="seg" data-v="b">Qora</button><button class="seg" data-v="random">Tasodifiy</button></div></div>' +
      '<label class="lbl">Vaqt</label><div class="row-3" data-setup="tc">' + TCS.map(function (t, i) { return '<button class="seg' + (i === 5 ? " active" : "") + '" data-v="' + i + '">' + t.id + "<small>" + t.cat + "</small></button>"; }).join("") + "</div>" +
      (type === "CHESS" ? '<label class="lbl">FEN (ixtiyoriy)</label><input class="input mono" data-setup="fen" placeholder="rnbqkbnr/... w KQkq - 0 1" />' : "") +
      '<p class="err hidden" data-setup="err"></p>' +
      '<button class="btn btn-brass w-full" data-setup="start" style="margin-top:14px">' + icon("play") + " Boshlash</button></div>";
  }
  function bindSetup(container, type, onStarted) {
    container.innerHTML = setupHTML(type);
    var opts = { mode: "AI", diff: "MEDIUM", color: "w", tc: TCS[5], fen: "" };
    container.addEventListener("click", function (e) {
      var seg = e.target.closest(".seg"); if (!seg) return;
      var group = seg.parentElement.dataset.setup;
      $$(".seg", seg.parentElement).forEach(function (s) { s.classList.remove("active"); });
      seg.classList.add("active");
      if (group === "mode") { opts.mode = seg.dataset.v; $("[data-setup=aiOpts]", container).classList.toggle("hidden", opts.mode !== "AI"); }
      if (group === "diff") opts.diff = seg.dataset.v;
      if (group === "color") opts.color = seg.dataset.v;
      if (group === "tc") opts.tc = TCS[Number(seg.dataset.v)];
    });
    $("[data-setup=start]", container).addEventListener("click", function () {
      var errEl = $("[data-setup=err]", container); errEl.classList.add("hidden");
      if (opts.mode === "ONLINE") { showPage("online"); return; }
      var fenInput = $("[data-setup=fen]", container);
      opts.fen = fenInput ? fenInput.value.trim() : "";
      if (type === "CHESS" && opts.fen) { try { CE.parseFen(opts.fen); } catch (e2) { errEl.textContent = "FEN noto'g'ri"; errEl.classList.remove("hidden"); return; } }
      var color = opts.color === "random" ? (Math.random() < 0.5 ? "w" : "b") : opts.color;
      onStarted(createArena(type, { mode: opts.mode, diff: opts.diff, human: color, tc: opts.tc, fen: opts.fen }));
    });
  }

  /* ---------- arena ---------- */
  var arenas = {};
  function createArena(type, opts) {
    var a = {
      type: type, mode: opts.mode, diff: opts.diff, human: opts.human, tc: opts.tc,
      state: type === "CHESS" ? CE.initial(opts.fen) : KE.initial(),
      keys: [], moves: [], snaps: [], selected: null, viewPly: null, flipped: opts.mode === "AI" && opts.human === "b",
      over: false, result: null, reason: null, clocks: opts.tc.cat === "UNTIMED" ? null : { w: opts.tc.sec * 1000, b: opts.tc.sec * 1000 },
      lastMoveAt: null, started: false, online: null, es: null, promo: null, busy: false
    };
    a.keys = [type === "CHESS" ? CE.key(a.state) : KE.deserialize(KE.serialize(a.state)).keys[0]];
    if (type === "CHECKERS") a.keys = a.state.keys.slice();
    mountArena(a);
    if (a.mode === "AI" && aiColor(a) === a.state.turn) setTimeout(function () { aiStep(a); }, 400);
    return a;
  }
  function aiColor(a) { return a.human === "w" ? "b" : "w"; }
  function mountArena(a) {
    var wrap = a.type === "CHESS" ? $("#chessArena") : $("#checkersArena");
    var setupWrap = a.type === "CHESS" ? $("#chessSetupWrap") : $("#checkersSetupWrap");
    setupWrap.classList.add("hidden"); wrap.classList.remove("hidden");
    wrap.innerHTML = '<div class="arena"><div class="board-col"><div class="clockbar" data-clock="top"></div><div class="board-frame"><div class="board" data-board></div></div><div class="clockbar" data-clock="bottom"></div></div>' +
      '<aside class="side-panel"><div class="side-head"><b>' + (a.type === "CHESS" ? "Shaxmat" : "Rus shashkasi") + '</b><span class="badge">' + a.mode + " · " + tcLabel(a.tc) + '</span></div>' +
      '<div class="status" data-status></div><div class="moves" data-moves></div><div class="moves-nav"><button data-mv="first">' + icon("first") + '</button><button data-mv="prev">' + icon("left") + '</button><button data-mv="next">' + icon("right") + '</button><button data-mv="live">' + icon("last") + '</button></div>' +
      '<div class="actions"><div class="grid-4"><button class="act" data-act="flip">' + icon("flip") + "Ag'darish</button><button class=\"act\" data-act=\"undo\">" + icon("undo") + "Orqaga</button><button class=\"act\" data-act=\"draw\">" + icon("draw") + "Durrang</button><button class=\"act danger\" data-act=\"resign\">" + icon("flag") + "Taslim</button></div>" +
      '<div class="mini-row"><button class="mini" data-act="copy">' + icon("copy") + "Nusxa</button><button class=\"mini\" data-act=\"export\">" + icon("download") + "Export</button><button class=\"mini\" data-act=\"restart\">" + icon("refresh") + "Qayta</button></div>" +
      '<button class="btn btn-ghost w-full" data-act="new">' + icon("play") + " Yangi sozlash</button></div></aside></div>";
    a.el = { board: $("[data-board]", wrap), top: $('[data-clock="top"]', wrap), bottom: $('[data-clock="bottom"]', wrap), status: $("[data-status]", wrap), moves: $("[data-moves]", wrap), wrap: wrap };
    a.el.board.addEventListener("click", function (e) { var sqEl = e.target.closest(".sq"); if (sqEl) onSquare(a, sqEl.dataset.sq); });
    a.el.board.addEventListener("dragstart", function (e) { var p = e.target.closest(".piece"); if (!p) return; var sqEl = p.closest(".sq"); e.dataTransfer.setData("text/plain", sqEl.dataset.sq); a.selected = sqEl.dataset.sq; renderBoard(a); });
    a.el.board.addEventListener("dragover", function (e) { e.preventDefault(); });
    a.el.board.addEventListener("drop", function (e) { e.preventDefault(); var sqEl = e.target.closest(".sq"); var from = e.dataTransfer.getData("text/plain"); if (sqEl && from) tryMove(a, from, sqEl.dataset.sq); });
    $$(".moves-nav button", wrap).forEach(function (b) { b.addEventListener("click", function () { var n = a.moves.length; var cur = a.viewPly === null ? n : a.viewPly; if (b.dataset.mv === "first") a.viewPly = 0; if (b.dataset.mv === "prev") a.viewPly = Math.max(0, cur - 1); if (b.dataset.mv === "next") a.viewPly = cur + 1 >= n ? null : cur + 1; if (b.dataset.mv === "live") a.viewPly = null; renderArena(a); }); });
    $$("[data-act]", wrap).forEach(function (b) { b.addEventListener("click", function () { action(a, b.dataset.act); }); });
    renderArena(a);
    arenas[a.type] = a;
    return a;
  }
  function displayState(a) {
    if (a.viewPly === null) return a.state;
    if (a.viewPly === 0) return a.type === "CHESS" ? CE.parseFen(a.initialFen || CE.fen(a.state)) : KE.deserialize(a.initialSer || KE.serialize(a.state));
    var m = a.moves[a.viewPly - 1];
    return m ? (a.type === "CHESS" ? CE.parseFen(m.fen) : KE.deserialize(m.ser)) : a.state;
  }
  function renderBoard(a) {
    var st = displayState(a);
    var board = a.type === "CHESS" ? st.board : st.board;
    var turn = st.turn;
    var legal = a.viewPly === null && !a.over ? (a.type === "CHESS" ? CE.legalMoves(st, a.selected) : KE.legal(st, a.selected)) : [];
    var targets = {}; legal.forEach(function (m) { targets[m.to] = m; });
    var status = a.type === "CHESS" ? CE.status(st, a.keys) : KE.status(st);
    var last = a.viewPly === null ? a.moves[a.moves.length - 1] : a.moves[a.viewPly - 1];
    var rows = a.flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
    var cols = a.flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
    var t = THEMES[settings.board] || THEMES.walnut;
    var html = "";
    rows.forEach(function (r, ri) {
      cols.forEach(function (c, ci) {
        var s = KE.sq(r, c), light = (r + c) % 2 === 0, p = board[r][c];
        var sel = a.selected === s, isLast = last && (last.from === s || last.to === s);
        var chk = a.type === "CHESS" && status.checkSq === s;
        var tgt = targets[s];
        var mandatory = a.type === "CHECKERS" && status.mustCapture && status.mandatoryFrom.indexOf(s) >= 0;
        var ghost = a.type === "CHECKERS" && st.chain && st.chain.captured.indexOf(s) >= 0;
        html += '<div class="sq" data-sq="' + s + '" style="background:' + (light ? "var(--sq-light)" : "var(--sq-dark)") + '">';
        if (isLast) html += '<span class="overlay" style="background:rgba(200,162,82,.45)"></span>';
        if (sel) html += '<span class="overlay" style="background:rgba(16,185,129,.45)"></span>';
        if (chk) html += '<span class="overlay" style="background:radial-gradient(circle,rgba(220,38,38,.85),rgba(220,38,38,0) 75%)"></span>';
        if (settings.coords && ci === 0) html += '<span class="coord rank" style="color:' + (light ? t.cl : t.cd) + '">' + (8 - r) + "</span>";
        if (settings.coords && ri === 7) html += '<span class="coord file" style="color:' + (light ? t.cl : t.cd) + '">' + "abcdefgh"[c] + "</span>";
        if (settings.hints && tgt) html += a.type === "CHESS" ? (tgt.captured ? '<span class="hint-cap"></span>' : '<span class="hint-dot"></span>') : (tgt.isCapture ? '<span class="hint-chk"></span>' : '<span class="hint-dot"></span>');
        if (mandatory && !sel) html += '<span class="mandatory"></span>';
        if (p) {
          var canDrag = a.viewPly === null && !a.over && p.c === turn && (a.mode !== "AI" || turn === a.human) && (a.mode !== "ONLINE" || turn === a.myColor);
          html += '<div class="piece' + (a.type === "CHECKERS" ? " disc" : "") + (ghost ? " ghost" : "") + '" draggable="' + canDrag + '">' + (a.type === "CHESS" ? chessSVG(p.t, p.c) : discSVG(p.c, p.k, ghost)) + "</div>";
        }
        html += "</div>";
      });
    });
    a.el.board.innerHTML = html;
    if (a.promo) {
      var pop = document.createElement("div"); pop.className = "promo-pop";
      pop.innerHTML = '<div class="promo-card"><p>Dama tanlang</p><div class="promo-row">' + ["q","r","b","n"].map(function (p2) { return '<button data-promo="' + p2 + '">' + chessSVG(p2, a.promo.color) + "</button>"; }).join("") + "</div></div>";
      pop.addEventListener("click", function (e) { var b = e.target.closest("[data-promo]"); if (b) { var pr = a.promo; a.promo = null; tryMove(a, pr.from, pr.to, b.dataset.promo); } else if (e.target === pop) { a.promo = null; renderBoard(a); } });
      a.el.board.parentElement.appendChild(pop);
    }
  }
  function fmtClock(ms) { if (ms === null) return "--:--"; var s = Math.max(0, Math.floor(ms / 1000)); var m = Math.floor(s / 60); return (m < 10 ? "0" : "") + m + ":" + (s % 60 < 10 ? "0" : "") + (s % 60); }
  function renderClocks(a) {
    var st = a.state, turn = st.turn;
    var names = a.mode === "ONLINE" && a.dto ? { w: a.dto.whitePlayer ? a.dto.whitePlayer.displayName : "Oq", b: a.dto.blackPlayer ? a.dto.blackPlayer.displayName : "Qora" } : a.mode === "AI" ? (a.human === "w" ? { w: "Siz", b: "AI (" + a.diff + ")" } : { w: "AI (" + a.diff + ")", b: "Siz" }) : { w: "1-o'yinchi (Oq)", b: "2-o'yinchi (Qora)" };
    var topColor = a.flipped ? "w" : "b", botColor = a.flipped ? "b" : "w";
    [["top", topColor], ["bottom", botColor]].forEach(function (pair) {
      var el = a.el[pair[0]], color = pair[1];
      var active = !a.over && turn === color;
      var ms = a.clocks ? a.clocks[color] : null;
      el.className = "clockbar" + (active ? " active" : "");
      el.innerHTML = '<div class="who"><div class="avatar" style="background:' + (color === "w" ? "#C8A252" : "#64748B") + '">' + names[color].slice(0, 2).toUpperCase() + '<span class="side" style="background:' + (color === "w" ? "#F7F1E3" : "#1D2024") + '"></span></div><div><div class="name">' + names[color] + '</div><div class="sub">' + (color === "w" ? "Oq" : "Qora") + "</div></div></div>" +
        '<div class="clock' + (active && ms !== null && ms < 20000 ? " low" : "") + '">' + (a.clocks ? fmtClock(ms) : "Cheksiz") + "</div>";
    });
  }
  function renderMoves(a) {
    var pairs = [], num = 0;
    a.moves.forEach(function (m) {
      if (m.color === "w") { num++; pairs.push({ num: num, w: m }); }
      else { var last = pairs[pairs.length - 1]; if (last && last.w && !last.b) last.b = m; else { num++; pairs.push({ num: num, b: m }); } }
    });
    var cur = a.viewPly === null ? a.moves.length : a.viewPly;
    a.el.moves.innerHTML = pairs.length ? pairs.map(function (p) {
      return '<div class="move-row"><span class="num">' + p.num + (p.w ? "." : "...") + "</span>" +
        (p.w ? '<button data-ply="' + p.w.ply + '" class="' + (cur === p.w.ply ? "cur" : "") + '">' + p.w.notation + "</button>" : "<span></span>") +
        (p.b ? '<button data-ply="' + p.b.ply + '" class="' + (cur === p.b.ply ? "cur" : "") + '">' + p.b.notation + "</button>" : "<span></span>") + "</div>";
    }).join("") : '<div class="empty">Hali yurish yo\'q</div>';
    $$("button[data-ply]", a.el.moves).forEach(function (b) { b.addEventListener("click", function () { var ply = Number(b.dataset.ply); a.viewPly = ply === a.moves.length ? null : ply; renderArena(a); }); });
    if (a.viewPly === null) a.el.moves.scrollTop = a.el.moves.scrollHeight;
  }
  function renderStatus(a) {
    var st = displayState(a);
    var status = a.type === "CHESS" ? CE.status(st, a.keys) : KE.status(st);
    var txt, cls;
    if (a.over) { txt = (a.result === "WHITE_WIN" ? "Oq yutdi" : a.result === "BLACK_WIN" ? "Qora yutdi" : "Durrang") + " · " + (a.reason || "").replace(/_/g, " "); cls = "gold"; }
    else if (a.viewPly !== null) { txt = "Ko'rish: " + a.viewPly + "/" + a.moves.length; cls = "muted"; }
    else if (a.type === "CHECKERS" && status.inChain) { txt = "Zanjir: " + status.chainSq.toUpperCase() + " dan davom eting"; cls = "amber"; }
    else if (a.type === "CHECKERS" && status.mustCapture) { txt = (st.turn === "w" ? "Oq" : "Qora") + " · Olish majburiy"; cls = "amber"; }
    else if (a.type === "CHESS" && status.check) { txt = (st.turn === "w" ? "Oq" : "Qora") + " shohda!"; cls = "red"; }
    else { txt = (st.turn === "w" ? "Oq" : "Qora") + " yuradi"; cls = "green"; }
    a.el.status.className = "status " + cls; a.el.status.textContent = txt;
  }
  function renderArena(a) { if (!a.state || !a.el) return; renderBoard(a); renderClocks(a); renderMoves(a); renderStatus(a); }

  function onSquare(a, s) {
    if (a.viewPly !== null || a.over || a.busy) return;
    var st = a.state, turn = st.turn;
    if (a.mode === "AI" && turn !== a.human) return;
    if (a.mode === "ONLINE" && turn !== a.myColor) return;
    var piece = a.type === "CHESS" ? st.board[KE.rc(s).r][KE.rc(s).c] : st.board[KE.rc(s).r][KE.rc(s).c];
    if (a.selected) {
      var legal = a.type === "CHESS" ? CE.legalMoves(st, a.selected) : KE.legal(st, a.selected);
      var m = legal.filter(function (x) { return x.to === s; })[0];
      if (m) {
        if (a.type === "CHESS" && m.promo && !settings.autoQ) { a.promo = { from: a.selected, to: s, color: turn }; a.selected = null; renderBoard(a); return; }
        tryMove(a, a.selected, s, m.promo ? (settings.autoQ ? "q" : m.promo) : undefined);
        return;
      }
      if (a.selected === s) { a.selected = null; renderBoard(a); return; }
      if (a.type === "CHECKERS" && st.chain) return;
    }
    if (piece && piece.c === turn) {
      if (a.type === "CHECKERS") { var stt = KE.status(st); if (stt.mustCapture && stt.mandatoryFrom.indexOf(s) < 0) return; }
      a.selected = s;
    } else a.selected = null;
    renderBoard(a);
  }
  function snapshot(a) {
    a.snaps.push({ state: a.type === "CHESS" ? CE.fen(a.state) : KE.serialize(a.state), keys: a.keys.slice(), moves: a.moves.slice(), clocks: a.clocks ? { w: a.clocks.w, b: a.clocks.b } : null, over: a.over, result: a.result, reason: a.reason });
  }
  function tryMove(a, from, to, promo) {
    if (a.mode === "ONLINE") { onlineMove(a, from, to, promo); return; }
    var before = a.state;
    var res = a.type === "CHESS" ? CE.apply(before, from, to, promo) : KE.apply(before, from, to);
    if (!res.ok) { beep("error"); a.selected = null; renderBoard(a); return; }
    snapshot(a);
    if (!a.initialFen && a.type === "CHESS") a.initialFen = CE.fen(before);
    if (!a.initialSer && a.type === "CHECKERS") a.initialSer = KE.serialize(before);
    var turnDone = a.type === "CHESS" ? true : res.turnDone;
    var color = before.turn;
    if (a.clocks && a.started) {
      var elapsed = Date.now() - (a.lastMoveAt || Date.now());
      a.clocks[color] = Math.max(0, a.clocks[color] - elapsed);
      if (turnDone) a.clocks[color] += a.tc.inc * 1000;
    }
    a.started = true; a.lastMoveAt = Date.now();
    a.state = res.state;
    if (a.type === "CHESS") a.keys.push(CE.key(res.state)); else a.keys = res.state.keys.slice();
    if (turnDone) a.moves.push({ ply: a.moves.length + 1, color: color, notation: res.san || res.notation, from: res.from, to: res.to, fen: a.type === "CHESS" ? CE.fen(res.state) : null, ser: a.type === "CHECKERS" ? KE.serialize(res.state) : null });
    a.selected = null; a.viewPly = null;
    var status = a.type === "CHESS" ? CE.status(a.state, a.keys) : KE.status(a.state);
    var took = a.type === "CHESS" ? !!res.captured : !!(res.captured && res.captured.length);
    beep(status.over ? "end" : (a.type === "CHESS" && status.check) ? "check" : took ? "capture" : "move");
    if (status.over) finish(a, status.result, status.reason);
    renderArena(a);
    saveLocalHistory(a);
    if (!a.over && a.mode === "AI" && a.state.turn === aiColor(a)) setTimeout(function () { aiStep(a); }, 350);
  }
  function aiStep(a) {
    if (a.over || a.mode !== "AI" || a.state.turn !== aiColor(a)) return;
    if (a.type === "CHESS") { var mv = CE.aiMove(a.state, a.diff); if (mv) tryMove(a, mv.from, mv.to, mv.promotion); }
    else {
      var steps = KE.aiTurn(a.state, a.diff);
      (function next(i) { if (i >= steps.length || a.over) return; tryMove(a, steps[i].from, steps[i].to); setTimeout(function () { next(i + 1); }, 300); })(0);
    }
  }
  function finish(a, result, reason) { a.over = true; a.result = result; a.reason = reason; saveLocalHistory(a, true); }
  function action(a, act) {
    if (act === "flip") { a.flipped = !a.flipped; renderArena(a); }
    if (act === "new") { if (a.es) a.es.close(); var wrap = a.type === "CHESS" ? $("#chessArena") : $("#checkersArena"); wrap.classList.add("hidden"); wrap.innerHTML = ""; (a.type === "CHESS" ? $("#chessSetupWrap") : $("#checkersSetupWrap")).classList.remove("hidden"); }
    if (act === "restart") { if (a.es) a.es.close(); var opts = { mode: a.mode, diff: a.diff, human: a.human, tc: a.tc, fen: a.initialFen || "" }; if (a.mode === "ONLINE") { showPage("online"); return; } var wrap2 = a.type === "CHESS" ? $("#chessArena") : $("#checkersArena"); wrap2.innerHTML = ""; createArena(a.type, opts); }
    if (act === "copy") { var txt = a.type === "CHESS" ? CE.fen(a.state) : KE.serialize(a.state); navigator.clipboard && navigator.clipboard.writeText(txt); }
    if (act === "export") {
      var body, name, mime;
      if (a.type === "CHESS") { body = CE.pgn(a.moves.map(function (m) { return m.notation; }), { result: a.result, fen: a.initialFen, white: "White", black: a.mode === "AI" ? "AI" : "Black" }); name = "grandgrid-chess.pgn"; mime = "application/x-chess-pgn"; }
      else { body = JSON.stringify({ variant: "RUSSIAN_8X8", result: a.result, moves: a.moves.map(function (m) { return m.notation; }), final: a.state }, null, 2); name = "grandgrid-checkers.json"; mime = "application/json"; }
      var blob = new Blob([body], { type: mime }); var url = URL.createObjectURL(blob); var link = document.createElement("a"); link.href = url; link.download = name; link.click(); URL.revokeObjectURL(url);
    }
    if (act === "undo") {
      if (a.mode === "ONLINE" || !a.snaps.length) return;
      var count = a.mode === "AI" && a.moves.length >= 2 && a.moves[a.moves.length - 1].color === aiColor(a) ? 2 : 1;
      var snap = null;
      while (count-- > 0 && a.snaps.length) snap = a.snaps.pop();
      if (!snap) return;
      a.state = a.type === "CHESS" ? CE.parseFen(snap.state) : KE.deserialize(snap.state);
      a.keys = snap.keys; a.moves = snap.moves; a.clocks = snap.clocks; a.over = snap.over; a.result = snap.result; a.reason = snap.reason;
      a.selected = null; a.viewPly = null; renderArena(a);
    }
    if (act === "resign") {
      if (a.over) return;
      if (a.mode === "ONLINE") { api("/api/games/" + a.online + "/resign", { method: "POST" }).then(function (d) { updateFromDTO(a, d.game); }).catch(function () {}); return; }
      var color = a.mode === "AI" ? a.human : a.state.turn;
      finish(a, color === "w" ? "BLACK_WIN" : "WHITE_WIN", "resignation"); renderArena(a);
    }
    if (act === "draw") {
      if (a.over) return;
      if (a.mode === "ONLINE") { api("/api/games/" + a.online + "/draw", { method: "POST", body: JSON.stringify({ action: "offer" }) }).then(function (d) { updateFromDTO(a, d.game); }).catch(function () {}); return; }
      finish(a, "DRAW", "agreement"); renderArena(a);
    }
  }

  /* ---------- clocks ---------- */
  setInterval(function () {
    Object.keys(arenas).forEach(function (k) {
      var a = arenas[k];
      if (!a.el || !a.clocks || a.over || !a.started || a.viewPly !== null) return;
      if (a.mode === "ONLINE") return; // server-authoritative
      var turn = a.state.turn;
      a.clocks[turn] = Math.max(0, a.clocks[turn] - 100);
      if (a.clocks[turn] <= 0) { finish(a, turn === "w" ? "BLACK_WIN" : "WHITE_WIN", "timeout"); }
      renderClocks(a); if (a.over) renderStatus(a);
    });
  }, 100);

  /* ---------- local history ---------- */
  function saveLocalHistory(a, force) {
    if (a.mode === "ONLINE") return;
    if (!force && !a.over && a.moves.length === 0) return;
    var hist = JSON.parse(localStorage.getItem("gg_static_history") || "[]");
    var entry = { id: a.id || (a.id = "local-" + Date.now()), type: a.type, mode: a.mode, moves: a.moves.length, result: a.result, reason: a.reason, date: new Date().toISOString(), over: a.over };
    var idx = hist.findIndex(function (h) { return h.id === entry.id; });
    if (idx >= 0) hist[idx] = entry; else hist.unshift(entry);
    localStorage.setItem("gg_static_history", JSON.stringify(hist.slice(0, 40)));
  }

  /* ---------- online ---------- */
  function requireUser() { if (!user) { openAuth("login"); return false; } return true; }
  function updateFromDTO(a, dto) {
    a.dto = dto; a.online = dto.id;
    a.state = a.type === "CHESS" ? CE.parseFen(dto.currentState) : KE.deserialize(dto.currentState);
    a.keys = a.type === "CHESS" ? (dto.stateMeta.positionHistory || []) : a.state.keys.slice();
    a.moves = dto.moves.map(function (m) { return { ply: m.ply, color: m.color, notation: m.notation, from: m.fromSquare, to: m.toSquare, fen: a.type === "CHESS" ? m.stateAfter : null, ser: a.type === "CHECKERS" ? m.stateAfter : null }; });
    a.clocks = dto.timeControl === "UNTIMED" ? null : { w: dto.whiteTimeMs, b: dto.blackTimeMs };
    a.lastMoveAt = dto.lastMoveAt ? new Date(dto.lastMoveAt).getTime() : null;
    a.started = dto.moveCount > 0;
    a.over = dto.status !== "ACTIVE"; a.result = dto.result; a.reason = dto.endReason;
    a.myColor = user && dto.whitePlayer && dto.whitePlayer.id === user.id ? "w" : user && dto.blackPlayer && dto.blackPlayer.id === user.id ? "b" : null;
    a.flipped = a.myColor === "b";
    renderArena(a);
  }
  function startOnline(gameId, type) {
    api("/api/games/" + gameId).then(function (d) {
      var a = { type: type, mode: "ONLINE", diff: null, human: null, tc: { cat: d.game.timeControl, sec: d.game.initialTimeSec, inc: d.game.incrementSec }, state: null, keys: [], moves: [], snaps: [], selected: null, viewPly: null, flipped: false, over: false, result: null, reason: null, clocks: null, lastMoveAt: null, started: false, online: gameId, es: null, promo: null, busy: false };
      mountArena(a); updateFromDTO(a, d.game);
      showPage(type === "CHESS" ? "chess" : "checkers");
      try {
        a.es = new EventSource("/api/games/" + gameId + "/stream");
        a.es.addEventListener("game:sync", function (e) { updateFromDTO(a, JSON.parse(e.data)); });
        a.es.addEventListener("game:update", function (e) { updateFromDTO(a, JSON.parse(e.data)); });
      } catch (e) {}
    }).catch(function (err) { alert(err.message); });
  }
  function onlineMove(a, from, to, promo) {
    a.busy = true;
    api("/api/games/" + a.online + "/move", { method: "POST", body: JSON.stringify({ from: from, to: to, promotion: promo }) })
      .then(function (d) { a.busy = false; updateFromDTO(a, d.game); beep("move"); })
      .catch(function (err) { a.busy = false; beep("error"); alert(err.message); renderArena(a); });
  }
  var onlineType = "CHESS";
  function renderOnlineType() {
    $("#onlineType").innerHTML = ["CHESS", "CHECKERS"].map(function (t) { return '<button class="seg' + (onlineType === t ? " active" : "") + '" data-ot="' + t + '">' + (t === "CHESS" ? "Shaxmat" : "Shashka") + "</button>"; }).join("");
    $$("#onlineType .seg").forEach(function (b) { b.addEventListener("click", function () { onlineType = b.dataset.ot; renderOnlineType(); loadRooms(); }); });
  }
  function loadRooms() {
    if (!API_ON) { $("#roomsList").innerHTML = '<div class="empty">Onlayn rejim server bilan ishlaydi. Lokal/AI rejimlar fayl sifatida ochilganda ham ishlaydi.</div>'; return; }
    api("/api/rooms?gameType=" + onlineType).then(function (d) {
      $("#roomsList").innerHTML = d.rooms.length ? d.rooms.map(function (r) {
        return '<div class="room-row"><div><b>' + r.host.displayName + '</b> <span class="mono elo">' + r.host.rating + '</span><div class="sub mono">' + r.code + " · " + r.timeControl + "</div></div>" +
          (user && r.host.id === user.id ? '<button class="btn btn-rose" data-close="' + r.code + '">Yopish</button>' : '<button class="btn btn-brass" data-join="' + r.code + '">Qo\'shilish</button>') + "</div>";
      }).join("") : '<div class="empty">Ochiq xonalar yo\'q</div>';
      $$("[data-join]").forEach(function (b) { b.addEventListener("click", function () { joinRoom(b.dataset.join); }); });
      $$("[data-close]").forEach(function (b) { b.addEventListener("click", function () { api("/api/rooms/" + b.dataset.close, { method: "DELETE" }).then(loadRooms); }); });
    }).catch(function () { $("#roomsList").innerHTML = '<div class="empty">Serverga ulanib bo\'lmadi</div>'; });
  }
  function joinRoom(code) {
    if (!requireUser()) return;
    api("/api/rooms/join", { method: "POST", body: JSON.stringify({ code: code }) }).then(function (d) { startOnline(d.gameId, d.game ? d.game.gameType : onlineType); }).catch(function (e) { alert(e.message); });
  }
  $("#createRoomBtn").addEventListener("click", function () {
    if (!requireUser()) return;
    var tc = TCS[Number($("#onlineTC").value)];
    api("/api/rooms", { method: "POST", body: JSON.stringify({ gameType: onlineType, timeControl: tc.cat, initialTimeSec: tc.sec, incrementSec: tc.inc, hostColor: "random", isPrivate: $("#onlinePrivate").checked }) })
      .then(function (d) {
        $("#roomReady").classList.remove("hidden");
        $("#roomReady").innerHTML = '<div class="code">' + d.room.code + '</div><p class="hint">Kodni ulashing. Raqib qo\'shilganda avtomatik boshlanadi.</p>';
        var poll = setInterval(function () { api("/api/rooms/" + d.room.code).then(function (r) { if (r.room.gameId) { clearInterval(poll); $("#roomReady").classList.add("hidden"); startOnline(r.room.gameId, onlineType); } }).catch(function () {}); }, 2000);
      }).catch(function (e) { alert(e.message); });
  });
  $("#joinBtn").addEventListener("click", function () { joinRoom($("#joinCode").value.trim().toUpperCase()); });
  $("#matchBtn").addEventListener("click", function () {
    if (!requireUser()) return;
    var tc = TCS[Number($("#onlineTC").value)];
    api("/api/rooms/matchmake", { method: "POST", body: JSON.stringify({ gameType: onlineType, timeControl: tc.cat, initialTimeSec: tc.sec, incrementSec: tc.inc }) })
      .then(function (d) { if (d.matched) startOnline(d.gameId, onlineType); else $("#matchStatus").textContent = "Navbatda... raqib kutilmoqda"; })
      .catch(function (e) { alert(e.message); });
  });
  $("#refreshRooms").innerHTML = icon("refresh");
  $("#refreshRooms").addEventListener("click", loadRooms);
  $("#onlineTC").innerHTML = TCS.map(function (t, i) { return '<option value="' + i + '"' + (i === 4 ? " selected" : "") + ">" + tcLabel(t) + "</option>"; }).join("");
  if (API_ON) { try { var lobbyES = new EventSource("/api/rooms/stream"); lobbyES.addEventListener("match:started", function (e) { var d = JSON.parse(e.data); $("#matchStatus").textContent = ""; startOnline(d.gameId, onlineType); }); lobbyES.addEventListener("lobby:updated", loadRooms); } catch (e) {} }

  /* ---------- leaderboard / history / metrics ---------- */
  var lbType = "CHESS";
  $$("[data-lb]").forEach(function (b) { b.addEventListener("click", function () { lbType = b.dataset.lb; $$("[data-lb]").forEach(function (x) { x.classList.toggle("active", x === b); }); loadLeaderboard(lbType); }); });
  function loadLeaderboard(type) {
    if (!API_ON) { $("#lbWrap").innerHTML = '<div class="empty">Reyting server bilan ishlaydi</div>'; return; }
    api("/api/leaderboard?gameType=" + type).then(function (d) {
      $("#lbWrap").innerHTML = '<table class="table"><tr><th>#</th><th>O\'yinchi</th><th class="r">Elo</th><th class="r">W/D/L</th><th class="r">%</th></tr>' +
        d.entries.map(function (e) { return "<tr><td>" + e.rank + "</td><td><b>" + e.displayName + "</b> <span class='mono' style='color:var(--muted)'>@" + e.username + "</span></td><td class='r elo'>" + e.rating + "</td><td class='r mono'>" + e.wins + "/" + e.draws + "/" + e.losses + "</td><td class='r mono'>" + e.winRate + "%</td></tr>"; }).join("") + "</table>";
    }).catch(function () { $("#lbWrap").innerHTML = '<div class="empty">Yuklab bo\'lmadi</div>'; });
  }
  function loadHistory() {
    var local = JSON.parse(localStorage.getItem("gg_static_history") || "[]");
    var rows = local.map(function (h) { return "<tr><td>" + (h.type === "CHESS" ? "Shaxmat" : "Shashka") + " · " + h.mode + "</td><td class='mono'>" + h.moves + " yurish</td><td>" + (h.result || "davom") + "</td><td class='r'>" + new Date(h.date).toLocaleDateString() + "</td></tr>"; }).join("");
    $("#historyWrap").innerHTML = rows ? '<table class="table"><tr><th>O\'yin</th><th>Yurish</th><th>Natija</th><th class="r">Sana</th></tr>' + rows + "</table>" : '<div class="empty">Hali o\'yin yo\'q</div>';
    if (API_ON && user) {
      api("/api/games?mine=true&limit=20").then(function (d) {
        var server = d.games.map(function (g) { return "<tr><td>" + (g.gameType === "CHESS" ? "Shaxmat" : "Shashka") + " · " + g.mode + "</td><td class='mono'>" + g.moveCount + "</td><td>" + (g.result || g.status) + "</td><td class='r'><button class='mini' data-open='" + g.id + "' data-type='" + g.gameType + "'>Ochish</button></td></tr>"; }).join("");
        if (server) $("#historyWrap").innerHTML = '<h2>Server o\'yinlari</h2><table class="table">' + server + "</table><hr class='sep'><h2>Lokal</h2>" + $("#historyWrap").innerHTML;
        $$("[data-open]").forEach(function (b) { b.addEventListener("click", function () { startOnline(b.dataset.open, b.dataset.type); }); });
      }).catch(function () {});
    }
  }
  function loadMetrics() {
    if (!API_ON) { $("#homeMetrics").innerHTML = '<div class="metric"><b>2</b><span>O\'yin</span></div><div class="metric"><b>3</b><span>AI daraja</span></div><div class="metric"><b>8x8</b><span>Taxta</span></div><div class="metric"><b>0</b><span>Emoji</span></div>'; return; }
    api("/api/overview").then(function (d) {
      $("#homeMetrics").innerHTML = '<div class="metric"><b>' + d.totalPlayers + '</b><span>O\'yinchi</span></div><div class="metric"><b>' + d.activeGames + '</b><span>Faol o\'yin</span></div><div class="metric"><b>' + d.openRooms + '</b><span>Xona</span></div><div class="metric"><b>' + d.totalGames + '</b><span>O\'yinlar</span></div>';
    }).catch(function () {});
  }

  /* ---------- settings UI ---------- */
  function renderSettings() {
    $("#themeOpts").innerHTML = ["dark", "light", "system"].map(function (t) { return '<button class="seg' + (settings.theme === t ? " active" : "") + '" data-th="' + t + '">' + (t === "dark" ? "Tungi" : t === "light" ? "Kunduzgi" : "Tizim") + "</button>"; }).join("");
    $$("#themeOpts .seg").forEach(function (b) { b.addEventListener("click", function () { settings.theme = b.dataset.th; saveSettings(); applyTheme(); renderSettings(); Object.keys(arenas).forEach(function (k) { renderArena(arenas[k]); }); }); });
    $("#boardOpts").innerHTML = Object.keys(THEMES).map(function (k) { return '<button class="seg' + (settings.board === k ? " active" : "") + '" data-bd="' + k + '">' + THEMES[k].label + "</button>"; }).join("");
    $$("#boardOpts .seg").forEach(function (b) { b.addEventListener("click", function () { settings.board = b.dataset.bd; saveSettings(); applyTheme(); renderSettings(); Object.keys(arenas).forEach(function (k) { renderArena(arenas[k]); }); }); });
    $("#setCoords").checked = settings.coords; $("#setHints").checked = settings.hints; $("#setSound").checked = settings.sound; $("#setAutoQ").checked = settings.autoQ;
  }
  ["setCoords", "setHints", "setSound", "setAutoQ"].forEach(function (id) {
    $("#" + id).addEventListener("change", function (e) {
      var key = { setCoords: "coords", setHints: "hints", setSound: "sound", setAutoQ: "autoQ" }[id];
      settings[key] = e.target.checked; saveSettings(); Object.keys(arenas).forEach(function (k) { renderArena(arenas[k]); });
    });
  });

  /* ---------- init ---------- */
  var hubType = "CHESS";
  $$("[data-hub]").forEach(function (b) { b.addEventListener("click", function () { hubType = b.dataset.hub; $$("[data-hub]").forEach(function (x) { x.classList.toggle("active", x === b); }); bindSetup($("#hubSetup"), hubType, function (a) { showPage(hubType === "CHESS" ? "chess" : "checkers"); }); }); });
  bindSetup($("#hubSetup"), "CHESS", function () { showPage("chess"); });
  bindSetup($("#chessSetup"), "CHESS", function () {});
  bindSetup($("#checkersSetup"), "CHECKERS", function () {});
  renderOnlineType(); renderSettings(); applyTheme(); renderUser(); refreshUser(); loadMetrics();
  showPage("home");
})();
