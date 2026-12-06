/* =====================================================================
   Komorebi — Study Notes units (shared by index.html and notes.html)
   The list of units (Math, CS / Programming, …) lives in localStorage so
   the dashboard can read it without opening the notes database:
     komorebi.folders.v1 = [{ id, name, opened, count }]
   `opened` is when the unit was last opened on the Study Notes page (ms);
   `count` is how many pages it holds. Sections, pages and files live in
   IndexedDB (js/notes/notes.js).
   ===================================================================== */
(function () {
  "use strict";

  var KEY = "komorebi.folders.v1";
  var DEFAULTS = [
    { id: "math",      name: "Math" },
    { id: "cs",        name: "CS / Programming" },
    { id: "finance",   name: "Finance" },
    { id: "language",  name: "日本語" },
    { id: "reading",   name: "Reading Notes" },
    { id: "resources", name: "Resources" }
  ];

  function clean(u) {
    var name = u.name;
    if (u.id === "language" && name === "Language (日本語)") name = "日本語"; // the earlier default name
    var out = { id: String(u.id), name: name };
    if (+u.opened) out.opened = +u.opened;
    if (typeof u.count === "number") out.count = u.count;
    return out;
  }
  function list() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY));
      if (Array.isArray(v)) return v.filter(function (u) { return u && u.id && typeof u.name === "string"; }).map(clean);
    } catch (e) { /* fall back to the defaults */ }
    return DEFAULTS.map(clean);
  }
  function save(units) {
    try { localStorage.setItem(KEY, JSON.stringify(units.map(clean))); return true; } catch (e) { return false; }
  }
  // mark a unit as just opened
  function touch(id) {
    var units = list();
    units.forEach(function (u) { if (u.id === id) u.opened = Date.now(); });
    save(units);
  }
  // the n most recently opened units; units never opened follow in list order
  function recent(n) {
    return list().map(function (u, i) { return { u: u, i: i }; })
      .sort(function (a, b) { return (b.u.opened || 0) - (a.u.opened || 0) || a.i - b.i; })
      .slice(0, n).map(function (x) { return x.u; });
  }

  window.KomorebiUnits = { KEY: KEY, list: list, save: save, touch: touch, recent: recent };
})();
