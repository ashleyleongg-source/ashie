/* =====================================================================
   Komorebi — Study Notes · View tab
   Full screen and focus mode, the two sidebars, page colour and paper,
   zoom, going back and forward through pages, and light or dark.
   Page colour and paper belong to the page (saved with it); the rest are
   preferences of this browser (komorebi.notes.prefs.v1).
   ===================================================================== */
(function () {
  "use strict";

  var NB = window.NB;
  if (!NB || !NB.ui) return;
  var ui = NB.ui, el = NB.el, $ = NB.$, page = NB.pageWrap, scroll = NB.scrollEl;
  var prefs = NB.prefs, body = document.body;

  /* ---------- full screen and focus mode ---------- */
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () { NB.toast("This browser didn't allow full screen."); });
  }
  document.addEventListener("fullscreenchange", ui.refresh);
  var exitFocus = el("button", { type: "button", class: "nb-focus-exit", "data-tip": "Leave focus mode", "data-keys": "Esc" }, ["Leave focus mode"]);
  exitFocus.hidden = true;
  NB.editorEl.appendChild(exitFocus);
  function setFocus(on) {
    body.classList.toggle("nb-focus", on);
    exitFocus.hidden = !on;
    ui.refresh();
    requestAnimationFrame(fitIfNeeded);
  }
  exitFocus.addEventListener("click", function () { setFocus(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || !body.classList.contains("nb-focus") || e.defaultPrevented) return;
    if (document.querySelector(".nb-pop, dialog[open]") || (NB.ink && NB.ink.tool !== "type")) return;
    setFocus(false);
  });
  ui.tool("view", "screen", { id: "fullscreen", label: "Full screen", icon: "fullscreen", type: "toggle", prio: 1, always: true, run: fullscreen, pressed: function () { return !!document.fullscreenElement; } });
  ui.tool("view", "screen", {
    id: "focusMode", label: "Focus mode", icon: "focus", type: "toggle", prio: 1, always: true, hint: "Hides everything but the page and the ribbon",
    run: function () { setFocus(!body.classList.contains("nb-focus")); }, pressed: function () { return body.classList.contains("nb-focus"); }
  });

  /* ---------- the sidebars ---------- */
  function applySidebars() {
    body.classList.toggle("nb-hide-sections", prefs.sections === false);
    body.classList.toggle("nb-hide-pages", prefs.pages === false);
    requestAnimationFrame(fitIfNeeded);
  }
  ui.tool("view", "panes", {
    id: "showSections", label: "Sections sidebar", icon: "sections", type: "toggle", prio: 2, always: true,
    run: function () { prefs.sections = prefs.sections === false; NB.savePrefs(); applySidebars(); }, pressed: function () { return prefs.sections !== false; }
  });
  ui.tool("view", "panes", {
    id: "showPages", label: "Pages sidebar", icon: "pages", type: "toggle", prio: 2, always: true,
    run: function () { prefs.pages = prefs.pages === false; NB.savePrefs(); applySidebars(); }, pressed: function () { return prefs.pages !== false; }
  });

  /* ---------- page colour and paper (saved with the page) ---------- */
  var COLOURS = [["#fdfbf7", "Paper", "paper"], ["#fbf4e6", "Cream", "cream"], ["#fbece8", "Blush", "blush"], ["#eef2e5", "Sage", "sage"],
    ["#e9f0f5", "Sky", "sky"], ["#f0ecf5", "Lavender", "lavender"], ["#f1efec", "Stone", "stone"]];
  var PAPER = [["", "Blank"], ["lined", "Lined"], ["narrow", "Narrow lines"], ["squared", "Squared"], ["dotted", "Dotted"]];
  function applyPage() {
    var bg = NB.loaded ? NB.getMeta("bg") : null, paper = NB.loaded ? NB.getMeta("paper") : null;
    if (bg) scroll.setAttribute("data-bg", bg); else scroll.removeAttribute("data-bg");
    if (paper) page.setAttribute("data-paper", paper); else page.removeAttribute("data-paper");
  }
  NB.on("load", applyPage);
  NB.on("meta", applyPage);
  function setPageMeta(key, value) {
    NB.checkpoint();
    NB.setMeta(key, value || null);
    applyPage();
  }
  ui.tool("view", "page", {
    id: "pageColour", label: "Page colour", icon: "bucket", type: "menu", prio: 2,
    menu: function (close) {
      var cur = NB.getMeta("bg");
      return ui.swatches({
        colors: COLOURS.map(function (c) { return [c[0], c[1]]; }), current: (COLOURS.filter(function (c) { return c[2] === cur; })[0] || [""])[0],
        none: "No colour", custom: false, label: "Page colour",
        pick: function (hex) { close(); var c = COLOURS.filter(function (x) { return x[0] === hex; })[0]; setPageMeta("bg", c ? c[2] : null); }
      });
    }
  });
  ui.tool("view", "page", {
    id: "paper", label: "Paper", icon: "paper", type: "menu", prio: 2,
    menu: function () {
      var cur = NB.getMeta("paper") || "";
      return PAPER.map(function (p) { return { label: p[1], checked: cur === p[0], run: function () { setPageMeta("paper", p[0]); } }; });
    }
  });

  /* ---------- zoom ---------- */
  var ZOOMS = [.5, .67, .75, .8, .9, 1, 1.1, 1.25, 1.5, 1.75, 2];
  function setZoom(z, fit) {
    z = Math.max(.5, Math.min(2.5, Math.round(z * 100) / 100));
    prefs.zoom = z;
    prefs.fit = !!fit;
    NB.savePrefs();
    page.style.zoom = z === 1 ? "" : String(z);
    ui.refresh();
  }
  function step(dir) {
    var z = prefs.zoom || 1;
    var next = dir > 0 ? ZOOMS.filter(function (x) { return x > z + .001; })[0] : ZOOMS.filter(function (x) { return x < z - .001; }).pop();
    if (next) setZoom(next);
  }
  // the page (at most 900px wide) fills the width of the editor
  function fitWidth() {
    var cs = getComputedStyle(scroll);
    var avail = scroll.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 8;
    setZoom(Math.max(.5, Math.min(2.5, avail / 900)), true);
  }
  function fitIfNeeded() { if (prefs.fit) fitWidth(); }
  window.addEventListener("resize", fitIfNeeded);
  ui.tool("view", "zoom", { id: "zoomOut", label: "Zoom out", icon: "zoomOut", keys: "Mod+Alt+-", prio: 2, always: true, run: function () { step(-1); }, disabled: function () { return (prefs.zoom || 1) <= .5; } });
  ui.tool("view", "zoom", {
    id: "zoomLevel", label: "Zoom", type: "select", width: 62, prio: 2, always: true,
    value: function () { return Math.round((prefs.zoom || 1) * 100) + "%"; },
    menu: function () {
      var z = prefs.zoom || 1;
      return ZOOMS.map(function (x) { return { label: Math.round(x * 100) + "%", checked: Math.abs(x - z) < .001 && !prefs.fit, run: function () { setZoom(x); } }; })
        .concat([{ sep: true }, { label: "Fit to width", icon: "fitWidth", checked: !!prefs.fit, run: fitWidth }]);
    }
  });
  ui.tool("view", "zoom", { id: "zoomIn", label: "Zoom in", icon: "zoomIn", keys: "Mod+Alt+=", prio: 2, always: true, run: function () { step(1); }, disabled: function () { return (prefs.zoom || 1) >= 2; } });
  ui.tool("view", "zoom", { id: "fitWidth", label: "Fit to width", icon: "fitWidth", type: "toggle", prio: 3, always: true, run: function () { if (prefs.fit) setZoom(1); else fitWidth(); }, pressed: function () { return !!prefs.fit; } });
  ui.shortcut("Mod+Alt+0", function () { setZoom(1); }, { always: true });

  /* ---------- page history: back, forward, recently viewed ---------- */
  var trail = [], at = -1, travelling = false;
  prefs.recent = Array.isArray(prefs.recent) ? prefs.recent : [];
  NB.on("load", function (rec) {
    if (!rec) return;
    prefs.recent = [rec.id].concat(prefs.recent.filter(function (id) { return id !== rec.id; })).slice(0, 12);
    NB.savePrefs();
    if (travelling) { travelling = false; return; }
    if (trail[at] === rec.id) return;
    trail = trail.slice(0, at + 1);
    trail.push(rec.id);
    at = trail.length - 1;
    ui.refresh();
  });
  function exists(id) { return NB.listPages().some(function (p) { return p.id === id; }); }
  function travel(dir) {
    var i = at + dir;
    while (i >= 0 && i < trail.length && !exists(trail[i])) i += dir;
    if (i < 0 || i >= trail.length) return;
    at = i;
    travelling = true;
    NB.goToPage(trail[i]);
  }
  ui.tool("view", "history", { id: "back", label: "Back", icon: "back", keys: "Mod+Alt+[", prio: 2, run: function () { travel(-1); }, disabled: function () { return at <= 0; } });
  ui.tool("view", "history", { id: "forward", label: "Forward", icon: "forward", keys: "Mod+Alt+]", prio: 3, run: function () { travel(1); }, disabled: function () { return at >= trail.length - 1; } });
  ui.tool("view", "history", {
    id: "recent", label: "Recently viewed pages", icon: "history", type: "menu", prio: 2, always: true,
    menu: function () {
      var pages = NB.listPages(), byId = {};
      pages.forEach(function (p) { byId[p.id] = p; });
      var items = prefs.recent.filter(function (id) { return byId[id]; }).map(function (id) {
        var p = byId[id];
        return { label: p.title || "Untitled page", hint: p.unitName + " › " + p.sectionName, checked: NB.loaded && NB.loaded.id === id, run: function () { NB.goToPage(id); } };
      });
      return items.length ? items : [{ note: "Pages you open appear here." }];
    }
  });

  /* ---------- light and dark ---------- */
  function applyDark() { body.classList.toggle("nb-dark", !!prefs.dark); }
  ui.tool("view", "theme", {
    id: "dark", label: "Dark mode", icon: "moon", type: "toggle", prio: 2, always: true,
    run: function () { prefs.dark = !prefs.dark; NB.savePrefs(); applyDark(); }, pressed: function () { return !!prefs.dark; }
  });

  applySidebars();
  applyDark();
  if (prefs.zoom && prefs.zoom !== 1) page.style.zoom = String(prefs.zoom);
  if (prefs.fit) requestAnimationFrame(fitWidth);
})();
