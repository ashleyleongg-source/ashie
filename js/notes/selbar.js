/* =====================================================================
   Komorebi — Study Notes · the selection bar
   Highlight words in a note and a small bar floats over them: font, size,
   bold, italic, underline, highlight, bullets, numbering and link. Its
   buttons share one warm tooltip (js/notes/warm-tooltip.js).
   ===================================================================== */
(function () {
  "use strict";

  var NB = window.NB;
  if (!NB || !NB.ui || !window.WarmTooltip) return;
  var ui = NB.ui, el = NB.el, doc = NB.doc, prefs = NB.prefs;
  var COARSE = window.matchMedia && matchMedia("(pointer: coarse)").matches;
  var FONT_LABELS = NB.FONT_LABELS;
  var SIZES = [10, 12, 13, 14, 15, 16, 18, 20, 24, 28, 32, 40, 48];

  var tips = WarmTooltip.group({ delay: 400, warmWindow: 300, travel: 320, lean: 0 });
  var TIP = { surfaceColor: "#4a3a2f", inkColor: "#faf8f3", size: "sm", radius: 7, gap: 8 };

  /* ---------- the bar ---------- */
  var bar = el("div", { class: "nb-selbar", role: "toolbar", "aria-label": "Format the highlighted text" });
  bar.hidden = true;
  var menu = el("div", { class: "nb-selbar__menu", role: "menu" });
  menu.hidden = true;
  bar.appendChild(menu);
  document.body.appendChild(bar);
  var buttons = [];

  function btn(o) {
    var b = el("button", { type: "button", class: "nb-selbar__b" + (o.cls ? " " + o.cls : ""), "aria-label": o.label, tabindex: "-1" });
    if (o.icon) b.appendChild(ui.icon(o.icon));
    if (o.text) b.appendChild(el("span", { class: "nb-selbar__t", text: o.text, style: o.textStyle || null }));
    if (o.pressed) b.setAttribute("aria-pressed", "false");
    if (o.menu) { b.setAttribute("aria-haspopup", "menu"); b.setAttribute("aria-expanded", "false"); }
    // keep the note's selection: the bar never takes focus from a click
    b.addEventListener("mousedown", function (e) { e.preventDefault(); });
    b.addEventListener("click", function () {
      if (o.menu) { toggleMenu(b, o.menu); return; }
      closeMenu();
      o.run();
      after();
    });
    o.el = b;
    o.tip = tips.add(b, Object.assign({ content: o.label, shortcut: o.keys ? ui.keyText(o.keys) : null }, TIP));
    buttons.push(o);
    bar.insertBefore(b, menu);
    return o;
  }
  function sep() { bar.insertBefore(el("span", { class: "nb-selbar__sep", "aria-hidden": "true" }), menu); }

  function caretEl() { return NB.home ? NB.home.caretEl() : NB.selNode() || doc; }
  function curFont() { return NB.familyKey(getComputedStyle(caretEl()).fontFamily); }
  function curSize() { return Math.round(parseFloat(getComputedStyle(caretEl()).fontSize)) || 16; }
  function listKind() { var li = NB.closestIn(caretEl(), "li"); return li ? NB.kindOf(li.parentNode) : null; }
  function state(cmd) { return NB.home ? NB.home.state(cmd) : false; }
  function stepSize(dir) {
    var c = curSize();
    var n = dir > 0 ? SIZES.filter(function (s) { return s > c; })[0] : SIZES.filter(function (s) { return s < c; }).pop();
    if (n) NB.applySize(n);
  }

  var fontB = btn({
    label: "Font", cls: "nb-selbar__font", text: "Lora",
    menu: function () {
      var k = curFont();
      var items = [];
      NB.FONT_GROUPS.forEach(function (g) {
        items.push({ header: g[0] });
        g[1].forEach(function (key) {
          items.push({ label: FONT_LABELS[key] || key, font: NB.FONTS[key], checked: key === k, run: function () { NB.applyFont(key); } });
        });
      });
      return items;
    }
  });
  sep();
  btn({ label: "Smaller", icon: "minus", keys: "Mod+Shift+,", run: function () { stepSize(-1); } });
  var sizeB = btn({
    label: "Font size", cls: "nb-selbar__size", text: "16",
    menu: function () {
      var c = curSize();
      return SIZES.map(function (s) { return { label: String(s), checked: s === c, run: function () { NB.applySize(s); } }; });
    }
  });
  btn({ label: "Larger", icon: "plus", keys: "Mod+Shift+.", run: function () { stepSize(1); } });
  sep();
  btn({ label: "Bold", text: "B", textStyle: "font-weight:700", keys: "Mod+B", pressed: function () { return state("bold"); }, run: function () { NB.exec("bold"); } });
  btn({ label: "Italic", text: "I", textStyle: "font-style:italic", keys: "Mod+I", pressed: function () { return state("italic"); }, run: function () { NB.exec("italic"); } });
  btn({ label: "Underline", text: "U", textStyle: "text-decoration:underline;text-underline-offset:2px", keys: "Mod+U", pressed: function () { return state("underline"); }, run: function () { NB.exec("underline"); } });
  var hlB = btn({ label: "Highlight", icon: "highlight", cls: "nb-selbar__hl", keys: "Mod+Alt+H", run: function () { NB.highlight(prefs.hlColor || "#f8e7a2"); } });
  sep();
  btn({ label: "Bullets", icon: "bullets", keys: "Mod+Shift+8", pressed: function () { return listKind() === "ul"; }, run: function () { NB.setList("ul"); } });
  btn({ label: "Numbering", icon: "numbered", keys: "Mod+Shift+7", pressed: function () { return listKind() === "ol"; }, run: function () { NB.setList("ol"); } });
  sep();
  btn({ label: "Add link", icon: "link", keys: "Mod+K", run: function () { hide(); NB.openLinkDialog("web"); } });

  /* ---------- the font and size lists ---------- */
  var menuFor = null;
  function toggleMenu(b, items) {
    if (menuFor === b) { closeMenu(); return; }
    closeMenu();
    menuFor = b;
    b.setAttribute("aria-expanded", "true");
    tips.reset();
    menu.textContent = "";
    items().forEach(function (it) {
      if (it.header) { menu.appendChild(el("div", { class: "nb-selbar__head", role: "presentation", text: it.header })); return; }
      var m = el("button", { type: "button", role: "menuitemradio", class: "nb-selbar__mi" + (it.checked ? " is-on" : ""), "aria-checked": it.checked ? "true" : "false", tabindex: "-1" }, [
        el("span", { class: "nb-selbar__tick", "aria-hidden": "true" }, it.checked ? [ui.icon("check")] : []),
        el("span", { text: it.label, style: it.font ? "font-family:" + it.font : null })
      ]);
      m.addEventListener("mousedown", function (e) { e.preventDefault(); });
      m.addEventListener("click", function () { closeMenu(); it.run(); after(); });
      menu.appendChild(m);
    });
    menu.hidden = false;
    var br = bar.getBoundingClientRect(), r = b.getBoundingClientRect();
    menu.style.left = Math.max(0, r.left - br.left) + "px";
    menu.classList.toggle("is-up", bar.classList.contains("is-below") ? false : br.bottom + menu.offsetHeight + 8 > innerHeight);
    var on = menu.querySelector(".is-on");
    if (on) menu.scrollTop = on.offsetTop - menu.clientHeight / 2 + on.offsetHeight / 2;
  }
  function closeMenu() {
    if (!menuFor) return;
    menuFor.setAttribute("aria-expanded", "false");
    menuFor = null;
    menu.hidden = true;
  }

  /* ---------- when it shows, and where ---------- */
  var pointerDown = false, typing = false;
  function liveRange() {
    var s = window.getSelection();
    if (!s.rangeCount || s.isCollapsed) return null;
    var r = s.getRangeAt(0);
    if (!NB.inDoc(r.commonAncestorContainer) || !doc.isContentEditable) return null;
    if (!r.toString().trim()) return null;
    if (doc.querySelector(".note-crop")) return null;
    return r;
  }
  function rectOf(r) {
    var rects = Array.prototype.filter.call(r.getClientRects(), function (x) { return x.width > 0 || x.height > 0; });
    if (!rects.length) return r.getBoundingClientRect();
    var top = rects[0], box = r.getBoundingClientRect();
    return { top: top.top, bottom: box.bottom, left: box.left, right: box.right, width: box.width, height: box.bottom - top.top };
  }
  function place(r) {
    var rr = rectOf(r);
    var w = bar.offsetWidth, h = bar.offsetHeight;
    var sc = NB.scrollEl ? NB.scrollEl.getBoundingClientRect() : { top: 0, bottom: innerHeight };
    var below = COARSE || rr.top - h - 10 < Math.max(8, sc.top);
    if (below && rr.bottom + h + 10 > innerHeight - 8 && !COARSE) below = false;
    var top = below ? rr.bottom + (COARSE ? 18 : 10) : rr.top - h - 10;
    top = Math.max(8, Math.min(innerHeight - h - 8, top));
    var left = Math.max(8, Math.min(innerWidth - w - 8, rr.left + rr.width / 2 - w / 2));
    bar.style.left = Math.round(left) + "px";
    bar.style.top = Math.round(top) + "px";
    bar.classList.toggle("is-below", below);
    // the words scrolled out of the note: the bar waits out of sight
    bar.classList.toggle("is-off", rr.bottom < sc.top || rr.top > sc.bottom);
    // tooltips hang away from the text
    var side = below ? "bottom" : "top";
    if (bar.dataset.side !== side) {
      bar.dataset.side = side;
      buttons.forEach(function (o) { o.tip.set({ side: side }); });
    }
  }
  function paint() {
    var k = curFont();
    var ft = fontB.el.querySelector(".nb-selbar__t");
    ft.textContent = k ? FONT_LABELS[k] : "Font";
    ft.style.fontFamily = k ? NB.FONTS[k] : "";
    sizeB.el.querySelector(".nb-selbar__t").textContent = String(curSize());
    hlB.el.style.setProperty("--hl", prefs.hlColor || "#f8e7a2");
    buttons.forEach(function (o) {
      if (o.pressed) { var p = !!o.pressed(); o.el.setAttribute("aria-pressed", String(p)); o.el.classList.toggle("is-on", p); }
    });
  }
  function update() {
    if (pointerDown || typing) return;
    var r = liveRange();
    if (!r) { hide(); return; }
    var fresh = bar.hidden;
    bar.hidden = false;
    paint();
    place(r);
    if (fresh) {
      bar.classList.remove("is-in");
      void bar.offsetWidth;
      bar.classList.add("is-in");
    }
  }
  function hide() {
    if (bar.hidden) return;
    closeMenu();
    tips.reset();
    bar.hidden = true;
    delete bar.dataset.side;
  }
  // after a button: the selection may have moved (a list) — follow it
  function after() { requestAnimationFrame(update); }
  var queued = false;
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; update(); });
  }

  document.addEventListener("selectionchange", queue);
  NB.on("selection", queue);
  NB.on("load", hide);
  doc.addEventListener("pointerdown", function (e) { if (e.button === 0) { pointerDown = true; hide(); } });
  document.addEventListener("pointerup", function () { if (pointerDown) { pointerDown = false; setTimeout(queue, 0); } });
  document.addEventListener("pointercancel", function () { pointerDown = false; });
  // typing over the words puts the bar away until the next selection
  doc.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !bar.hidden) { e.preventDefault(); hide(); typing = true; return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key.length === 1 || e.key === "Backspace" || e.key === "Delete" || e.key === "Enter" || e.key === "Tab") { typing = true; hide(); }
  });
  doc.addEventListener("keyup", function (e) {
    if (/^(Shift|Arrow|Home|End|PageUp|PageDown)/.test(e.key) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a")) { typing = false; queue(); }
  });
  document.addEventListener("selectionchange", function () { var s = window.getSelection(); if (!s.rangeCount || s.isCollapsed) typing = false; });
  document.addEventListener("pointerdown", function (e) { if (!bar.contains(e.target)) closeMenu(); }, true);
  document.addEventListener("scroll", function () { if (!bar.hidden) queue(); }, true);
  window.addEventListener("resize", function () { if (!bar.hidden) queue(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && menuFor) { e.preventDefault(); closeMenu(); } }, true);

  NB.selbar = { el: bar, update: update, hide: hide, tips: tips };
})();
