/* Study Notes: drag the vertical dividers to resize the Sections and Pages
   columns (the note area takes the rest). Arrow keys move a focused divider;
   double-click or Home puts it back. Widths are kept in localStorage. */
(function () {
  "use strict";

  var body = document.querySelector(".nb-body");
  if (!body) return;
  var KEY = "komorebi.notes.cols.v1";
  var COLS = [
    { id: "nb-sections", prop: "--nb-sec-w", def: 162, min: 110, max: 380, label: "Resize the Sections column" },
    { id: "nb-pages", prop: "--nb-pg-w", def: 196, min: 130, max: 440, label: "Resize the Pages column" }
  ];
  var NOTE_MIN = 340;   // the note area never gets narrower than this
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }

  function width(c) {
    var w = Number(saved[c.id]);
    return w >= c.min && w <= c.max ? w : c.def;
  }
  function room(c, w) {
    // keep the note area wide enough: the other column's width counts against it
    var other = COLS.filter(function (x) { return x !== c; })[0];
    var max = Math.min(c.max, body.clientWidth - width(other) - NOTE_MIN);
    return Math.round(Math.max(c.min, Math.min(Math.max(c.min, max), w)));
  }
  function apply(c, w, keep) {
    saved[c.id] = w;
    body.style.setProperty(c.prop, w + "px");
    c.handle.setAttribute("aria-valuenow", String(w));
    if (keep) { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {} }
  }

  COLS.forEach(function (c) {
    var col = document.getElementById(c.id);
    if (!col) return;
    var h = document.createElement("div");
    h.className = "nb-split";
    h.setAttribute("role", "separator");
    h.setAttribute("aria-orientation", "vertical");
    h.setAttribute("aria-label", c.label);
    h.setAttribute("aria-controls", c.id);
    h.setAttribute("aria-valuemin", String(c.min));
    h.setAttribute("aria-valuemax", String(c.max));
    h.title = "Drag to resize · double-click to reset";
    h.tabIndex = 0;
    col.appendChild(h);
    c.handle = h;
    if (saved[c.id] != null) apply(c, width(c), false);
    else h.setAttribute("aria-valuenow", String(c.def));

    var drag = null;
    h.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      e.preventDefault();
      drag = { x: e.clientX, w: col.getBoundingClientRect().width };
      try { h.setPointerCapture(e.pointerId); } catch (err) {}
      document.body.classList.add("nb-resizing");
      h.classList.add("is-dragging");
    });
    h.addEventListener("pointermove", function (e) {
      if (!drag) return;
      apply(c, room(c, drag.w + e.clientX - drag.x), false);
    });
    function end() {
      if (!drag) return;
      drag = null;
      document.body.classList.remove("nb-resizing");
      h.classList.remove("is-dragging");
      apply(c, width(c), true);
    }
    h.addEventListener("pointerup", end);
    h.addEventListener("pointercancel", end);
    h.addEventListener("lostpointercapture", end);
    h.addEventListener("dblclick", function () { apply(c, room(c, c.def), true); });
    h.addEventListener("keydown", function (e) {
      var step = e.shiftKey ? 40 : 10, w = width(c);
      if (e.key === "ArrowLeft") w -= step;
      else if (e.key === "ArrowRight") w += step;
      else if (e.key === "Home") w = c.def;
      else return;
      e.preventDefault();
      apply(c, room(c, w), true);
    });
  });

  // a narrower window squeezes the columns back so the note area stays usable
  window.addEventListener("resize", function () {
    COLS.forEach(function (c) {
      if (!c.handle || saved[c.id] == null) return;
      var w = room(c, Number(saved[c.id]));
      if (w !== Number(saved[c.id])) { body.style.setProperty(c.prop, w + "px"); c.handle.setAttribute("aria-valuenow", String(w)); }
    });
  });
})();
