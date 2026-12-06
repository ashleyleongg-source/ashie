/* =====================================================================
   Komorebi — Study Notes notebook (notes.html)
   Units → Sections → Pages, with a rich-text editor that saves as you type.

   Storage (no backend; everything stays in this browser):
   - localStorage  komorebi.folders.v1      the units, shared with the dashboard (js/notes/units.js)
   - localStorage  komorebi.notes.view.v1   which section and page was last open in each unit
   - IndexedDB     komorebi-notes
       meta   { id: "tree", units: { unitId: [{ id, name, pages: [{ id, title }] }] } }
       pages  { id, unit, section, title, html, text, updated }
       files  { id, page, name, type, size, blob, added }   images and attachments
   Pages refer to their files with data-file="<id>"; the browser turns each
   into an object URL when the page opens, and the URL is stripped on save.
   ===================================================================== */
(function () {
  "use strict";

  var Units = window.KomorebiUnits;
  var VIEW_KEY = "komorebi.notes.view.v1";
  var OLD_NOTES_KEY = "komorebi.notes.v1";   // the dashboard's earlier notes, moved in once
  var MAX_IMAGE = 15 * 1024 * 1024;
  var MAX_FILE = 25 * 1024 * 1024;
  var SAVE_DELAY = 600;

  var FONTS = {
    serif:   "Lora, Georgia, serif",
    display: "'Cormorant Garamond', Garamond, serif",
    sans:    "'Helvetica Neue', Arial, sans-serif",
    mono:    "Menlo, Consolas, monospace"
  };

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else node.setAttribute(k, v === true ? "" : v);
    });
    (children || []).forEach(function (c) { if (c != null) node.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return node;
  }
  function icon(name) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "icon");
    svg.setAttribute("aria-hidden", "true");
    var use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#i-" + name);
    svg.appendChild(use);
    return svg;
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function fmtSize(n) {
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return Math.round(n / 1024) + " KB";
    return (n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0) + " MB";
  }
  function htmlText(html) {
    var t = document.createElement("template");
    t.innerHTML = html;
    return (t.content.textContent || "").replace(/\s+/g, " ").trim();
  }
  function readJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function errText(e) {
    if (!e) return "Something went wrong.";
    if (e.name === "QuotaExceededError") return "This browser is out of storage space for notes.";
    return e.message || String(e);
  }

  /* =====================================================================
     1. Storage (IndexedDB, with an in-memory stand-in if it is blocked)
     ===================================================================== */
  var db = null, dbError = null;
  var mem = { meta: {}, pages: {}, files: {} };

  function openDB() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error("This browser can't store notes (IndexedDB is unavailable).")); return; }
      var r;
      try { r = indexedDB.open("komorebi-notes", 1); } catch (e) { reject(e); return; }
      r.onupgradeneeded = function () {
        var d = r.result;
        ["meta", "pages", "files"].forEach(function (n) { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: "id" }); });
      };
      r.onsuccess = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error || new Error("The notes database could not be opened.")); };
      r.onblocked = function () { reject(new Error("Close other Komorebi tabs, then reload to open your notes.")); };
    });
  }
  function read(store, id) {
    if (!db) return Promise.resolve(mem[store][id]);
    return new Promise(function (resolve, reject) {
      try {
        var r = db.transaction(store, "readonly").objectStore(store).get(id);
        r.onsuccess = function () { resolve(r.result); };
        r.onerror = function () { reject(r.error); };
      } catch (e) { reject(e); }
    });
  }
  function readAll(store) {
    if (!db) return Promise.resolve(Object.keys(mem[store]).map(function (k) { return mem[store][k]; }));
    return new Promise(function (resolve, reject) {
      try {
        var r = db.transaction(store, "readonly").objectStore(store).getAll();
        r.onsuccess = function () { resolve(r.result || []); };
        r.onerror = function () { reject(r.error); };
      } catch (e) { reject(e); }
    });
  }
  // ops: [{ store, put: record } | { store, del: id }], written in one transaction
  function write(ops) {
    ops.forEach(function (o) { if ("put" in o) mem[o.store][o.put.id] = o.put; else delete mem[o.store][o.del]; });
    if (!db) return Promise.reject(dbError || new Error("Notes can't be saved in this browser."));
    return new Promise(function (resolve, reject) {
      var stores = ops.map(function (o) { return o.store; }).filter(function (s, i, a) { return a.indexOf(s) === i; });
      var t;
      try {
        t = db.transaction(stores, "readwrite");
        ops.forEach(function (o) { var s = t.objectStore(o.store); if ("put" in o) s.put(o.put); else s.delete(o.del); });
      } catch (e) { reject(e); return; }
      t.oncomplete = function () { resolve(); };
      t.onerror = function () { reject(t.error); };
      t.onabort = function () { reject(t.error || new Error("The save was interrupted.")); };
    });
  }

  /* ---------- the saving queue and the status in the toolbar ---------- */
  var writes = Promise.resolve();
  var pendingWrites = 0, lastError = null, dirty = null, saveTimer = 0;
  var statusEl = $("#nb-status"), statusText = $("#nb-status-text");

  function queue(ops) {
    pendingWrites++;
    showStatus();
    var job = writes.then(function () { return write(typeof ops === "function" ? ops() : ops); });
    writes = job.then(function () { pendingWrites--; lastError = null; showStatus(); },
                      function (e) { pendingWrites--; lastError = e; showStatus(); });
    return job;
  }
  function showStatus() {
    statusEl.classList.remove("is-saving", "is-error");
    var retry = statusEl.querySelector("button");
    if (retry) retry.remove();
    if (lastError) {
      statusEl.classList.add("is-error");
      statusText.textContent = (db ? "Couldn't save: " : "Not saved: ") + errText(lastError) + " ";
      if (db) statusEl.appendChild(el("button", { type: "button", text: "Retry" }));
    } else if (pendingWrites || dirty) {
      statusEl.classList.add("is-saving");
      statusText.textContent = "Saving…";
    } else {
      statusText.textContent = "Saved";
    }
  }
  statusEl.addEventListener("click", function (e) {
    if (!e.target.closest("button")) return;
    lastError = null;
    if (loaded) dirty = loaded.id;
    flushNow();
    saveTree();
  });

  var toastEl = $("#nb-toast"), toastTimer = 0;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 7000);
  }

  /* =====================================================================
     2. The notebook: units (shared list), sections and pages (the tree)
     ===================================================================== */
  var units = Units.list();
  var tree = { id: "tree", units: {} };
  var search = {};                      // pageId → { title, text } for Search
  var view = readJSON(VIEW_KEY, null) || { unit: null, at: {} };
  if (!view.at) view.at = {};
  var cur = { unit: null, section: null, page: null };
  var loaded = null;                    // the page record shown in the editor

  function sectionsOf(unitId) { return tree.units[unitId] || (tree.units[unitId] = []); }
  function findSection(id, unitId) {
    var found = null;
    (unitId ? [unitId] : Object.keys(tree.units)).forEach(function (u) {
      (tree.units[u] || []).forEach(function (s) { if (s.id === id) found = s; });
    });
    return found;
  }
  function locate(pageId) {
    var hit = null;
    units.forEach(function (u) {
      (tree.units[u.id] || []).forEach(function (s) {
        s.pages.forEach(function (p) { if (p.id === pageId) hit = { unit: u, section: s, page: p }; });
      });
    });
    return hit;
  }
  function saveView() {
    view.unit = cur.unit;
    if (cur.unit) view.at[cur.unit] = { section: cur.section, page: cur.page };
    try { localStorage.setItem(VIEW_KEY, JSON.stringify(view)); } catch (e) { /* not essential */ }
  }
  // the dashboard shows each unit's page count, read from the shared list
  function saveUnits() {
    units.forEach(function (u) {
      u.count = sectionsOf(u.id).reduce(function (n, s) { return n + s.pages.length; }, 0);
    });
    if (!Units.save(units)) toast("Couldn't save the list of units in this browser.");
  }
  function treeCopy() { return JSON.parse(JSON.stringify(tree)); }
  function saveTree() {
    saveUnits();
    return queue(function () { return [{ store: "meta", put: treeCopy() }]; });
  }

  /* ---------- the first visit: the mockup's example, plus any older notes ---------- */
  function frac(top, bottom) { return '<span class="note-frac"><span>' + top + "</span><span>" + bottom + "</span></span>"; }
  var SEED = {
    induction: [
      "<p>Mathematical induction is a proof technique for statements about positive integers. To prove that a statement <i>P</i>(<i>n</i>) holds for all <i>n</i> ≥ 1, we show:</p>",
      "<h3>Base case</h3>",
      '<p class="note-indent">Show that <i>P</i>(1) is true.</p>',
      "<h3>Inductive step</h3>",
      '<p class="note-indent">Assume <i>P</i>(<i>k</i>) is true for an arbitrary <i>k</i> ≥ 1 (inductive hypothesis), and prove that <i>P</i>(<i>k</i> + 1) is true.</p>',
      '<figure class="note-box" contenteditable="false"><div class="note-math">',
      '<span class="note-math__l"></span><span>1 + 2 + ⋯ + <i>n</i> = ' + frac("<i>n</i>(<i>n</i> + 1)", "2") + "</span>",
      '<span class="note-math__l"><i>n</i> = <i>k</i> :</span><span>1 + ⋯ + <i>k</i> = ' + frac("<i>k</i>(<i>k</i> + 1)", "2") + "</span>",
      '<span class="note-math__l"><i>n</i> = <i>k</i> + 1 :</span><span>1 + ⋯ + <i>k</i> + (<i>k</i> + 1)</span>',
      '<span class="note-math__l"></span><span>= ' + frac("(<i>k</i> + 1)(<i>k</i> + 2)", "2") + "</span>",
      '</div><figcaption contenteditable="true">Example from class</figcaption></figure>',
      "<p><br></p>"
    ].join(""),
    direct: [
      "<p>A direct proof starts from what is known and reaches the statement through a chain of true implications. To prove “if <i>p</i>, then <i>q</i>”, assume <i>p</i> and deduce <i>q</i>.</p>",
      "<h3>Example</h3>",
      '<p class="note-indent">If <i>n</i> is even, then <i>n</i>² is even. Write <i>n</i> = 2<i>m</i>; then <i>n</i>² = 4<i>m</i>² = 2(2<i>m</i>²), which is even.</p>',
      '<ul class="checklist"><li data-checked="true">State the assumption clearly</li><li data-checked="false">Use the definitions (even, odd, divides) explicitly</li><li data-checked="false">Finish with the statement you set out to prove</li></ul>'
    ].join(""),
    contradiction: [
      "<p>To prove a statement by contradiction, assume it is false and show that this leads to something impossible.</p>",
      "<h3>Example</h3>",
      '<p class="note-indent">√2 is irrational. Suppose √2 = <i>a</i>/<i>b</i> in lowest terms. Then <i>a</i>² = 2<i>b</i>², so <i>a</i> is even; writing <i>a</i> = 2<i>c</i> gives <i>b</i>² = 2<i>c</i>², so <i>b</i> is even too, which contradicts lowest terms.</p>'
    ].join("")
  };
  function seed() {
    var t = { id: "tree", units: {} }, pages = [], now = Date.now();
    units.forEach(function (u) { t.units[u.id] = []; });
    function page(sec, unitId, title, html) {
      var id = "p-" + uid();
      sec.pages.push({ id: id, title: title });
      pages.push({ id: id, unit: unitId, section: sec.id, title: title, html: html, text: htmlText(html), updated: now });
    }
    if (t.units.math) {
      var proof = { id: "s-" + uid(), name: "Proof Techniques", pages: [] };
      page(proof, "math", "Proof by induction", SEED.induction);
      page(proof, "math", "Direct proof", SEED.direct);
      page(proof, "math", "Proof by contradiction", SEED.contradiction);
      t.units.math.push(proof,
        { id: "s-" + uid(), name: "Sets & Relations", pages: [] },
        { id: "s-" + uid(), name: "Combinatorics", pages: [] },
        { id: "s-" + uid(), name: "Revision", pages: [] });
    }
    // notes written on the dashboard before this page existed
    var old = readJSON(OLD_NOTES_KEY, {});
    Object.keys(old || {}).forEach(function (unitId) {
      var list = old[unitId];
      if (!t.units[unitId] || !Array.isArray(list) || !list.length) return;
      var sec = { id: "s-" + uid(), name: "Saved notes", pages: [] };
      list.forEach(function (n) {
        var body = String(n.body || "").split(/\n{2,}/).map(function (para) {
          var p = document.createElement("p");
          p.textContent = para;
          return p.outerHTML.replace(/\n/g, "<br>");
        }).join("") || "<p><br></p>";
        page(sec, unitId, String(n.title || "Untitled"), body);
      });
      t.units[unitId].push(sec);
    });
    return { tree: t, pages: pages };
  }

  /* =====================================================================
     3. Rendering: units row, Sections, Pages, editor or empty state
     ===================================================================== */
  var unitsEl = $("#nb-units");
  var sectionList = $("#nb-section-list"), sectionsEmpty = $("#nb-sections-empty");
  var pageList = $("#nb-page-list"), pagesEmpty = $("#nb-pages-empty");
  var pageWrap = $("#nb-page"), emptyEl = $("#nb-empty"), toolbar = $("#nb-toolbar");
  var titleEl = $("#nb-page-title"), doc = $("#nb-doc"), editorEl = $("#nb-editor");
  var adding = null;      // "unit" | "section" while naming a new one
  var renaming = null;    // { kind: "section", id }

  function rowForm(kind, value, label) {
    var input = el("input", { type: "text", maxlength: "60", value: value || "", "aria-label": label, autocomplete: "off" });
    var form = el("form", { class: kind === "unit" ? "nb-unit-form" : "nb-row-form" }, [input]);
    var done = false;
    function finish(commit) {
      if (done) return;
      done = true;
      var name = input.value.trim();
      if (commit && name) onNamed(kind, name);
      else { adding = null; renaming = null; render(); }
    }
    form.addEventListener("submit", function (e) { e.preventDefault(); finish(true); });
    input.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.preventDefault(); finish(false); } });
    input.addEventListener("blur", function () { setTimeout(function () { finish(true); }, 0); });
    return form;
  }

  function renderUnits() {
    unitsEl.textContent = "";
    units.forEach(function (u) {
      unitsEl.appendChild(el("li", null, [el("button", {
        type: "button", class: "nb-unit", "data-unit": u.id, "aria-current": u.id === cur.unit ? "true" : null, text: u.name
      })]));
    });
    unitsEl.appendChild(el("li", null, [adding === "unit" ? rowForm("unit", "", "New unit name")
      : el("button", { type: "button", class: "nb-add nb-unit-add", "data-add": "unit", "aria-label": "New unit", title: "New unit" }, [icon("plus")])]));
    var active = unitsEl.querySelector("[aria-current]");
    if (active && active.scrollIntoView && unitsEl.scrollWidth > unitsEl.clientWidth) active.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function renderSections() {
    var secs = cur.unit ? sectionsOf(cur.unit) : [];
    sectionList.textContent = "";
    secs.forEach(function (s) {
      if (renaming && renaming.kind === "section" && renaming.id === s.id) {
        sectionList.appendChild(el("li", null, [rowForm("rename-section", s.name, "Section name")]));
        return;
      }
      sectionList.appendChild(el("li", null, [
        el("button", { type: "button", class: "nb-row", "data-section": s.id, "aria-current": s.id === cur.section ? "true" : null, text: s.name }),
        el("button", { type: "button", class: "nb-row__more", "data-more": "section", "data-id": s.id, "aria-label": "Options for the section " + s.name, "aria-haspopup": "menu", "aria-expanded": "false" }, [icon("more")])
      ]));
    });
    if (adding === "section") sectionList.appendChild(el("li", null, [rowForm("section", "", "New section name")]));
    sectionsEmpty.textContent = "";
    sectionsEmpty.hidden = !!secs.length || adding === "section" || !cur.unit;
    if (!sectionsEmpty.hidden) {
      sectionsEmpty.appendChild(el("p", { text: "No sections yet." }));
      sectionsEmpty.appendChild(el("button", { type: "button", class: "nb-link-btn", "data-add": "section" }, [icon("plus"), "New section"]));
      if (units.length > 1) sectionsEmpty.appendChild(el("div", null, [el("button", { type: "button", class: "nb-link-btn nb-link-btn--quiet", "data-remove-unit": cur.unit, text: "Remove this unit" })]));
    }
  }

  function renderPages() {
    var sec = cur.section && findSection(cur.section, cur.unit);
    var pages = sec ? sec.pages : [];
    pageList.textContent = "";
    pages.forEach(function (p) {
      var label = p.title ? el("span", { text: p.title }) : el("span", { class: "nb-row__untitled", text: "Untitled page" });
      pageList.appendChild(el("li", null, [
        el("button", { type: "button", class: "nb-row", "data-page": p.id, "aria-current": p.id === cur.page ? "page" : null }, [icon("page"), label]),
        el("button", { type: "button", class: "nb-row__more", "data-more": "page", "data-id": p.id, "aria-label": "Options for the page " + (p.title || "Untitled page"), "aria-haspopup": "menu", "aria-expanded": "false" }, [icon("more")])
      ]));
    });
    pagesEmpty.textContent = "";
    pagesEmpty.hidden = !!pages.length;
    if (!pagesEmpty.hidden) {
      if (sec) {
        pagesEmpty.appendChild(el("p", { text: "No pages yet." }));
        pagesEmpty.appendChild(el("button", { type: "button", class: "nb-link-btn", "data-add": "page" }, [icon("plus"), "New page"]));
      } else {
        pagesEmpty.appendChild(el("p", { text: "Choose or add a section first." }));
      }
    }
    $("#nb-add-page").disabled = !sec;
  }

  function renderEmpty() {
    var unit = units.filter(function (u) { return u.id === cur.unit; })[0];
    var sec = cur.section && findSection(cur.section, cur.unit);
    emptyEl.textContent = "";
    if (!unit) {
      emptyEl.appendChild(el("h2", { text: "No units yet" }));
      emptyEl.appendChild(el("p", { text: "Add a unit to start your notebook." }));
      emptyEl.appendChild(el("button", { type: "button", class: "btn", "data-add": "unit" }, [icon("plus"), "New unit"]));
    } else if (!sec) {
      emptyEl.appendChild(el("h2", { text: unit.name }));
      emptyEl.appendChild(el("p", { text: "Add a section to organise this unit, then fill it with pages." }));
      emptyEl.appendChild(el("button", { type: "button", class: "btn", "data-add": "section" }, [icon("plus"), "New section"]));
    } else {
      emptyEl.appendChild(el("h2", { text: sec.name }));
      emptyEl.appendChild(el("p", { text: "This section has no pages yet." }));
      emptyEl.appendChild(el("button", { type: "button", class: "btn", "data-add": "page" }, [icon("plus"), "New page"]));
    }
  }

  function renderFold() {
    var sec = cur.section && findSection(cur.section, cur.unit);
    var page = sec && cur.page && sec.pages.filter(function (p) { return p.id === cur.page; })[0];
    $("#nb-fold-sections-v").textContent = sec ? sec.name : "None";
    $("#nb-fold-pages-v").textContent = page ? (page.title || "Untitled page") : "None";
  }

  function render() {
    renderUnits();
    renderSections();
    renderPages();
    renderFold();
    // a name field that has just appeared takes the focus
    var field = document.querySelector(".nb-row-form input, .nb-unit-form input");
    if (field && document.activeElement !== field) { field.focus(); field.select(); }
  }

  /* ---------- moving around ---------- */
  function selectUnit(id, opts) {
    flushNow();
    opts = opts || {};
    cur.unit = id;
    Units.touch(id);
    units.forEach(function (u) { if (u.id === id) u.opened = Date.now(); });
    var secs = sectionsOf(id), at = view.at[id] || {};
    var sid = opts.section || at.section;
    var sec = secs.filter(function (s) { return s.id === sid; })[0] || secs[0];
    return selectSection(sec ? sec.id : null, { page: opts.page || at.page });
  }
  function selectSection(id, opts) {
    flushNow();
    opts = opts || {};
    cur.section = id;
    var sec = id && findSection(id, cur.unit);
    var pages = sec ? sec.pages : [];
    var p = pages.filter(function (x) { return x.id === opts.page; })[0] || pages[0];
    return openPage(p ? p.id : null);
  }

  var loadSeq = 0;
  function openPage(id) {
    flushNow();
    cur.page = id;
    saveView();
    render();
    var seq = ++loadSeq;
    loaded = null;
    if (!id) {
      pageWrap.hidden = true;
      emptyEl.hidden = false;
      toolbar.classList.add("is-off");
      renderEmpty();
      return Promise.resolve();
    }
    return read("pages", id).catch(function () { return null; }).then(function (rec) {
      if (seq !== loadSeq) return;
      var hit = locate(id);
      rec = rec || { id: id, unit: cur.unit, section: cur.section, title: hit ? hit.page.title : "", html: "<p><br></p>", text: "", updated: Date.now() };
      loaded = rec;
      titleEl.value = rec.title || "";
      sizeTitle();
      doc.innerHTML = sanitize(rec.html || "", true) || "<p><br></p>";
      hydrate(doc);
      emptyEl.hidden = true;
      pageWrap.hidden = false;
      sizeTitle();
      toolbar.classList.remove("is-off");
      editorEl.scrollTop = 0;
      savedRange = null;
      updateToolbar();
    });
  }

  /* ---------- clicks in the units row and the two sidebars ---------- */
  function onNamed(kind, name) {
    if (kind === "unit") {
      var u = { id: "u-" + uid(), name: name };
      units.push(u);
      tree.units[u.id] = [];
      adding = null;
      saveTree();
      selectUnit(u.id);
    } else if (kind === "section") {
      var s = { id: "s-" + uid(), name: name, pages: [] };
      sectionsOf(cur.unit).push(s);
      adding = null;
      saveTree();
      selectSection(s.id).then(function () {
        var b = sectionList.querySelector('[data-section="' + s.id + '"]');
        if (b) b.focus();
      });
    } else if (kind === "rename-section") {
      var sec = findSection(renaming.id, cur.unit);
      if (sec) sec.name = name;
      var rid = renaming.id;
      renaming = null;
      saveTree();
      render();
      var row = sectionList.querySelector('[data-section="' + rid + '"]');
      if (row) row.focus();
    }
  }

  function newPage() {
    var sec = cur.section && findSection(cur.section, cur.unit);
    if (!sec) return;
    flushNow();
    var id = "p-" + uid(), html = "<p><br></p>";
    sec.pages.push({ id: id, title: "" });
    var rec = { id: id, unit: cur.unit, section: sec.id, title: "", html: html, text: "", updated: Date.now() };
    search[id] = { title: "", text: "" };
    saveUnits();
    queue([{ store: "pages", put: rec }, { store: "meta", put: treeCopy() }]);
    closeFoldsOnPhone();
    return openPage(id).then(function () { titleEl.focus(); });
  }

  function filesIn(html) {
    var ids = [], re = /data-file="([^"]+)"/g, m;
    while ((m = re.exec(html || ""))) ids.push(m[1]);
    return ids;
  }
  // removes the given pages and their stored files
  function deletePages(pageIds) {
    return Promise.all(pageIds.map(function (id) { return read("pages", id).catch(function () { return null; }); })).then(function (recs) {
      var ops = [];
      recs.forEach(function (rec, i) {
        ops.push({ store: "pages", del: pageIds[i] });
        delete search[pageIds[i]];
        filesIn(rec && rec.html).forEach(function (f) { ops.push({ store: "files", del: f }); });
      });
      ops.push({ store: "meta", put: treeCopy() });
      saveUnits();
      return queue(ops);
    });
  }

  function removePage(id) {
    var hit = locate(id);
    if (!hit) return;
    if (!window.confirm('Delete the page "' + (hit.page.title || "Untitled page") + '"? This cannot be undone.')) return;
    if (cur.page === id) { dirty = null; clearTimeout(saveTimer); loaded = null; }
    var i = hit.section.pages.indexOf(hit.page);
    hit.section.pages.splice(i, 1);
    deletePages([id]);
    if (cur.page === id) {
      var next = hit.section.pages[i] || hit.section.pages[i - 1];
      openPage(next ? next.id : null);
    } else render();
  }

  function removeSection(id) {
    var secs = sectionsOf(cur.unit), sec = findSection(id, cur.unit);
    if (!sec) return;
    var n = sec.pages.length;
    if (!window.confirm('Delete the section "' + sec.name + '"' + (n ? " and its " + n + (n === 1 ? " page" : " pages") : "") + "? This cannot be undone.")) return;
    if (cur.section === id) { dirty = null; clearTimeout(saveTimer); loaded = null; }
    var i = secs.indexOf(sec);
    secs.splice(i, 1);
    deletePages(sec.pages.map(function (p) { return p.id; }));
    if (cur.section === id) {
      var next = secs[i] || secs[i - 1];
      selectSection(next ? next.id : null);
    } else render();
  }

  function removeUnit(id) {
    var u = units.filter(function (x) { return x.id === id; })[0];
    if (!u || units.length < 2) return;
    if (!window.confirm('Remove the unit "' + u.name + '"? This cannot be undone.')) return;
    var i = units.indexOf(u);
    units.splice(i, 1);
    var pageIds = [];
    sectionsOf(id).forEach(function (s) { s.pages.forEach(function (p) { pageIds.push(p.id); }); });
    delete tree.units[id];
    delete view.at[id];
    deletePages(pageIds);
    selectUnit((units[i] || units[i - 1]).id);
  }

  unitsEl.addEventListener("click", function (e) {
    var t = e.target.closest("[data-unit]");
    if (t && t.dataset.unit !== cur.unit) selectUnit(t.dataset.unit);
  });
  document.addEventListener("click", function (e) {
    var t;
    if ((t = e.target.closest("[data-add]"))) {
      var kind = t.dataset.add;
      if (kind === "page") { newPage(); return; }
      if (kind === "section" && !cur.unit) return;
      adding = kind;
      renaming = null;
      if (kind === "section") openFold("sections", true);
      render();
    } else if ((t = e.target.closest("[data-remove-unit]"))) {
      removeUnit(t.dataset.removeUnit);
    }
  });
  $("#nb-add-section").setAttribute("data-add", "section");
  $("#nb-add-page").setAttribute("data-add", "page");

  sectionList.addEventListener("click", function (e) {
    var t = e.target.closest("[data-section]");
    if (!t) return;
    if (t.dataset.section !== cur.section) selectSection(t.dataset.section);
    if (isPhone()) { openFold("sections", false); openFold("pages", true); }
  });
  sectionList.addEventListener("dblclick", function (e) {
    var t = e.target.closest("[data-section]");
    if (t) { renaming = { kind: "section", id: t.dataset.section }; render(); }
  });
  pageList.addEventListener("click", function (e) {
    var t = e.target.closest("[data-page]");
    if (!t) return;
    if (t.dataset.page !== cur.page) openPage(t.dataset.page);
    closeFoldsOnPhone();
  });

  /* ---------- a row's ⋯ menu: Rename, Delete ---------- */
  var rowMenu = $("#nb-row-menu"), rowTarget = null;
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-more]");
    if (!t) return;
    e.stopPropagation();
    if (rowTarget && rowTarget.btn === t && !rowMenu.hidden) { closeMenus(); return; }
    closeMenus();
    rowTarget = { kind: t.dataset.more, id: t.dataset.id, btn: t };
    var r = t.getBoundingClientRect();
    rowMenu.hidden = false;
    rowMenu.style.left = Math.min(r.left, window.innerWidth - rowMenu.offsetWidth - 8) + "px";
    rowMenu.style.top = Math.min(r.bottom + 4, window.innerHeight - rowMenu.offsetHeight - 8) + "px";
    t.setAttribute("aria-expanded", "true");
    openMenu = { menu: rowMenu, btn: t };
    rowMenu.querySelector("button").focus();
  }, true);
  rowMenu.addEventListener("click", function (e) {
    var b = e.target.closest("[data-row-act]");
    if (!b || !rowTarget) return;
    var act = b.dataset.rowAct, target = rowTarget;
    closeMenus(true);
    if (target.kind === "section") {
      if (act === "rename") { renaming = { kind: "section", id: target.id }; render(); }
      else removeSection(target.id);
    } else {
      if (act === "rename") {
        var go = target.id === cur.page ? Promise.resolve() : openPage(target.id);
        go.then(function () { titleEl.focus(); titleEl.select(); });
      } else removePage(target.id);
    }
  });

  /* ---------- small screens: the sidebars fold behind two buttons ---------- */
  var phoneMQ = window.matchMedia("(max-width: 900px)");
  function isPhone() { return phoneMQ.matches; }
  function openFold(which, open) {
    var btn = $("#nb-fold-" + which), col = $("#nb-" + which);
    btn.setAttribute("aria-expanded", String(open));
    col.classList.toggle("is-open", open);
  }
  function closeFoldsOnPhone() { if (isPhone()) { openFold("sections", false); openFold("pages", false); } }
  ["sections", "pages"].forEach(function (w) {
    $("#nb-fold-" + w).addEventListener("click", function () {
      var open = this.getAttribute("aria-expanded") !== "true";
      openFold(w, open);
      if (open) openFold(w === "sections" ? "pages" : "sections", false);
    });
  });

  /* =====================================================================
     4. Editor
     ===================================================================== */
  try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) { /* older browsers */ }

  /* ---------- autosave: the open page, a moment after each change ---------- */
  function markDirty() {
    if (!loaded || loaded.id !== cur.page) return;
    dirty = loaded.id;
    showStatus();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushNow, SAVE_DELAY);
  }
  // Writes the open page now. Called before every switch, so a delayed save
  // always writes the page it was made for and never lands on another note.
  function flushNow() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    if (!dirty) return;
    if (!loaded || loaded.id !== dirty) { dirty = null; showStatus(); return; }
    var rec = capture();
    dirty = null;
    loaded = rec;
    search[rec.id] = { title: rec.title, text: rec.text };
    var hit = locate(rec.id);
    if (hit) hit.page.title = rec.title;
    queue([{ store: "pages", put: rec }, { store: "meta", put: treeCopy() }]);
  }
  function capture() {
    var clone = doc.cloneNode(true);
    $$("img[data-file]", clone).forEach(function (i) { i.removeAttribute("src"); });
    $$("a.note-file[data-file]", clone).forEach(function (a) { a.removeAttribute("href"); });
    $$(".is-selected", clone).forEach(function (n) { n.classList.remove("is-selected"); });
    $$(".is-missing", clone).forEach(function (n) { n.classList.remove("is-missing"); });
    // the zero-width spaces that hold a font choice at the caret are dropped once text follows
    var walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT), n;
    while ((n = walker.nextNode())) if (n.data.length > 1 && n.data.indexOf("​") >= 0) n.data = n.data.replace(/​/g, "");
    return {
      id: loaded.id, unit: loaded.unit, section: loaded.section,
      title: titleEl.value.trim(),
      html: clone.innerHTML,
      text: (doc.innerText || doc.textContent || "").replace(/​/g, "").replace(/\s+/g, " ").trim(),
      updated: Date.now()
    };
  }
  window.addEventListener("pagehide", flushNow);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") flushNow(); });
  window.addEventListener("beforeunload", function (e) {
    flushNow();
    if (pendingWrites) { e.preventDefault(); e.returnValue = ""; }
  });

  /* ---------- title ---------- */
  // the title grows with its text; measured only while it is on screen
  // (a hidden field measures 0 and would collapse over the heading)
  function sizeTitle() {
    if (!titleEl.offsetParent) return;
    titleEl.style.height = "auto";
    titleEl.style.height = Math.max(titleEl.scrollHeight, 0) + "px";
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sizeTitle);
  window.addEventListener("pageshow", sizeTitle);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") sizeTitle(); });
  if (window.ResizeObserver) new ResizeObserver(function () { requestAnimationFrame(sizeTitle); }).observe(pageWrap);
  titleEl.addEventListener("input", function () {
    sizeTitle();
    var hit = loaded && locate(loaded.id);
    if (hit) {
      hit.page.title = titleEl.value.trim();
      var row = pageList.querySelector('[data-page="' + loaded.id + '"]');
      if (row) {
        var label = row.lastChild;
        label.textContent = hit.page.title || "Untitled page";
        label.className = hit.page.title ? "" : "nb-row__untitled";
      }
      renderFold();
    }
    markDirty();
  });
  titleEl.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      doc.focus();
      var r = document.createRange();
      r.setStart(doc, 0);
      r.collapse(true);
      var s = window.getSelection();
      s.removeAllRanges();
      s.addRange(r);
    }
  });
  window.addEventListener("resize", sizeTitle);

  /* ---------- the selection: kept while a toolbar control has focus ---------- */
  var savedRange = null;
  function inDoc(node) { return node && (node === doc || doc.contains(node)); }
  document.addEventListener("selectionchange", function () {
    var s = window.getSelection();
    if (!s.rangeCount) return;
    var r = s.getRangeAt(0);
    if (!inDoc(r.commonAncestorContainer)) return;
    savedRange = r.cloneRange();
    queueToolbar();
  });
  function sameRange(a, b) {
    return a && b && a.startContainer === b.startContainer && a.startOffset === b.startOffset && a.endContainer === b.endContainer && a.endOffset === b.endOffset;
  }
  // focus the note and put back the selection it had; returns that range
  function restore() {
    var s = window.getSelection();
    var live = s.rangeCount ? s.getRangeAt(0) : null;
    // the live selection wins while it is still in the note
    if (live && inDoc(live.commonAncestorContainer)) savedRange = live.cloneRange();
    if (document.activeElement !== doc) doc.focus({ preventScroll: true });
    if (!(savedRange && inDoc(savedRange.commonAncestorContainer))) {
      savedRange = document.createRange();
      savedRange.selectNodeContents(doc);
      savedRange.collapse(false);
    }
    live = s.rangeCount ? s.getRangeAt(0) : null;
    if (!sameRange(live, savedRange)) { s.removeAllRanges(); s.addRange(savedRange); }
    return s.getRangeAt(0);
  }
  function exec(cmd, value) {
    restore();
    document.execCommand("styleWithCSS", false, true);
    var ok = document.execCommand(cmd, false, value == null ? null : value);
    afterEdit();
    return ok;
  }
  function afterEdit() {
    var s = window.getSelection();
    if (s.rangeCount && inDoc(s.getRangeAt(0).commonAncestorContainer)) savedRange = s.getRangeAt(0).cloneRange();
    markDirty();
    updateToolbar();
  }
  function selNode() {
    var r = savedRange;
    if (!r) return null;
    var n = r.startContainer;
    return n.nodeType === 1 ? n : n.parentNode;
  }
  function closestIn(node, sel) {
    var n = node && node.nodeType === 3 ? node.parentNode : node;
    n = n && n.closest ? n.closest(sel) : null;
    return n && inDoc(n) && n !== doc ? n : null;
  }

  /* ---------- toolbar state follows the caret ---------- */
  var fontSel = $("#tb-font"), sizeSel = $("#tb-size"), blockSel = $("#tb-block");
  var tbQueued = false;
  function queueToolbar() { if (tbQueued) return; tbQueued = true; requestAnimationFrame(function () { tbQueued = false; updateToolbar(); }); }
  function setPressed(btn, on) { btn.setAttribute("aria-pressed", on ? "true" : "false"); }
  function familyKey(f) {
    f = (f || "").toLowerCase();
    if (f.indexOf("cormorant") >= 0) return "display";
    if (/menlo|consolas|monospace|courier/.test(f)) return "mono";
    if (/^["']?(helvetica|arial|sans-serif|system-ui|-apple-system)/.test(f)) return "sans";
    return "serif";
  }
  function updateToolbar() {
    if (!loaded) return;
    var node = selNode();
    if (!node || !inDoc(node)) node = doc.firstElementChild || doc;
    var elNode = node.nodeType === 1 ? node : node.parentNode;
    ["bold", "italic", "underline"].forEach(function (c) {
      var on = false;
      try { on = document.queryCommandState(c); } catch (e) { /* ignore */ }
      setPressed($('[data-cmd="' + c + '"]'), on);
    });
    var cs = getComputedStyle(elNode);
    fontSel.value = familyKey(cs.fontFamily);
    var px = String(Math.round(parseFloat(cs.fontSize)));
    $$("option[data-temp]", sizeSel).forEach(function (o) { if (o.value !== px) o.remove(); });
    if (!$$("option", sizeSel).some(function (o) { return o.value === px; })) {
      var opt = el("option", { "data-temp": "", text: px });
      var after = $$("option", sizeSel).filter(function (o) { return +o.value > +px; })[0];
      sizeSel.insertBefore(opt, after || null);
    }
    sizeSel.value = px;
    var block = closestIn(elNode, "h2, h3, h4, blockquote");
    blockSel.value = block ? (block.tagName === "H4" ? "h3" : block.tagName.toLowerCase()) : "p";
    var li = closestIn(elNode, "li"), kind = li ? kindOf(li.parentNode) : null;
    setPressed($("#tb-check"), kind === "check");
    setPressed($("#tb-ul"), kind === "ul" || kind === "ol");
  }

  /* ---------- font family and size: the selection, or the text typed next ---------- */
  // with no selection, an empty styled span holds the caret so the next
  // characters take the new font or size
  function styleAtCaret(prop, value) {
    var r = restore();
    var host = closestIn(r.startContainer, "span[data-caret]");
    if (host && host.textContent.replace(/​/g, "") === "") {
      host.style.setProperty(prop, value);
    } else {
      host = el("span", { "data-caret": "" });
      host.style.setProperty(prop, value);
      host.appendChild(document.createTextNode("​"));
      r.insertNode(host);
    }
    var nr = document.createRange();
    nr.setStart(host.firstChild, host.firstChild.length);
    nr.collapse(true);
    var s = window.getSelection();
    s.removeAllRanges();
    s.addRange(nr);
    savedRange = nr.cloneRange();
    markDirty();
    updateToolbar();
  }
  function applyFont(key) {
    var r = restore();
    if (r.collapsed) styleAtCaret("font-family", FONTS[key]);
    else exec("fontName", FONTS[key]);
  }
  function applySize(px) {
    var r = restore();
    if (r.collapsed) { styleAtCaret("font-size", px + "px"); return; }
    document.execCommand("styleWithCSS", false, true);
    document.execCommand("fontSize", false, "7");
    $$('[style*="xxx-large"]', doc).forEach(function (n) { n.style.fontSize = px + "px"; });
    $$('font[size="7"]', doc).forEach(function (f) {
      var span = el("span");
      span.style.fontSize = px + "px";
      while (f.firstChild) span.appendChild(f.firstChild);
      f.replaceWith(span);
    });
    afterEdit();
  }
  // tidy the caret holders once the caret leaves them
  doc.addEventListener("input", function () {
    $$("span[data-caret]", doc).forEach(function (s) {
      if (s.textContent.replace(/​/g, "") !== "") s.removeAttribute("data-caret");
    });
  });

  fontSel.addEventListener("change", function () { applyFont(fontSel.value); });
  sizeSel.addEventListener("change", function () { applySize(+sizeSel.value); });
  blockSel.addEventListener("change", function () {
    var v = blockSel.value;
    exec("formatBlock", "<" + v + ">");
  });
  // selects keep the note's selection: remember it as they take focus
  [fontSel, sizeSel, blockSel].forEach(function (s) {
    s.addEventListener("keydown", function (e) { if (e.key === "Escape") restore(); });
  });

  /* ---------- buttons: keep focus in the note while clicking ---------- */
  toolbar.addEventListener("mousedown", function (e) {
    if (e.target.closest("button")) e.preventDefault();
  });
  $$("[data-cmd]", toolbar).forEach(function (b) {
    b.addEventListener("click", function () {
      exec(b.dataset.cmd);
    });
  });

  /* ---------- highlight ---------- */
  var hlColor = "#f8e7a2";
  $("#tb-hl-swatch").style.background = hlColor;
  function highlight(color) {
    exec("hiliteColor", color === "none" ? "transparent" : color);
    if (color === "none") $$('[style*="background-color: transparent"]', doc).forEach(function (n) { n.style.removeProperty("background-color"); if (!n.getAttribute("style")) n.removeAttribute("style"); });
  }
  $("#tb-hl").addEventListener("click", function () { highlight(hlColor); });

  /* ---------- lists and checklists ---------- */
  // Lists are built here rather than with execCommand, which in Chrome
  // nests the list inside the paragraph and moves the caret.
  function kindOf(list) {
    if (!list || !/^(UL|OL)$/.test(list.nodeName)) return null;
    return list.nodeName === "OL" ? "ol" : list.classList.contains("checklist") ? "check" : "ul";
  }
  function makeList(kind) { return kind === "ol" ? el("ol") : el("ul", { class: kind === "check" ? "checklist" : null }); }
  function topOf(node, offset) {
    if (node === doc) return doc.childNodes[Math.min(offset, doc.childNodes.length - 1)] || null;
    return topBlock(node);
  }
  // the paragraphs, headings and list items the selection touches
  function selectedItems(r) {
    var a = topOf(r.startContainer, r.startOffset), b = topOf(r.endContainer, r.endOffset), out = [];
    for (var n = a; n; n = n.nextSibling) {
      if (n.nodeType === 1 && n.nodeName !== "FIGURE") {
        if (/^(UL|OL)$/.test(n.nodeName)) {
          Array.prototype.forEach.call(n.children, function (li) {
            if (li.nodeName === "LI" && (r.intersectsNode(li) || li.contains(r.startContainer))) out.push(li);
          });
        } else out.push(n);
      }
      if (n === b) break;
    }
    return out;
  }
  function liToP(li) {
    var list = li.parentNode, p = el("p"), rest = null;
    while (li.firstChild) p.appendChild(li.firstChild);
    if (!p.firstChild) p.appendChild(el("br"));
    if (li.nextElementSibling) {
      rest = list.cloneNode(false);
      while (li.nextSibling) rest.appendChild(li.nextSibling);
    }
    li.remove();
    list.after(p);
    if (rest) p.after(rest);
    if (!list.querySelector("li")) list.remove();
    return p;
  }
  function setKind(list, kind) {
    var target = list;
    if ((kind === "ol") !== (list.nodeName === "OL")) {
      target = makeList(kind);
      while (list.firstChild) target.appendChild(list.firstChild);
      list.replaceWith(target);
    }
    target.classList.toggle("checklist", kind === "check");
    if (!target.className) target.removeAttribute("class");
    Array.prototype.forEach.call(target.children, function (li) {
      if (kind === "check") { if (!li.hasAttribute("data-checked")) li.setAttribute("data-checked", "false"); }
      else li.removeAttribute("data-checked");
    });
  }
  function setList(kind) {
    var r = restore();
    var sc = r.startContainer, so = r.startOffset, ec = r.endContainer, eo = r.endOffset;
    var items = selectedItems(r);
    if (!items.length) {
      var p = el("p", null, [el("br")]);
      doc.appendChild(p);
      items = [p];
      sc = ec = p; so = eo = 0;
    }
    var allLi = items.every(function (n) { return n.nodeName === "LI"; });
    var first;
    if (allLi && items.every(function (li) { return kindOf(li.parentNode) === kind; })) {
      first = items.map(liToP)[0];                         // the same button again: back to paragraphs
    } else if (allLi) {
      items.map(function (li) { return li.parentNode; })
        .filter(function (l, i, arr) { return arr.indexOf(l) === i; })
        .forEach(function (l) { setKind(l, kind); });
      first = items[0];
    } else {
      var list = null;
      items.forEach(function (b, i) {
        if (b.nodeName === "LI") b = liToP(b);
        var li = el("li", kind === "check" ? { "data-checked": "false" } : null);
        while (b.firstChild) li.appendChild(b.firstChild);
        if (!li.firstChild) li.appendChild(el("br"));
        if (!list || list.nextSibling !== b) { list = makeList(kind); b.before(list); }
        list.appendChild(li);
        if (sc === b) sc = li;
        if (ec === b) ec = li;
        b.remove();
        if (i === 0) first = li;
      });
    }
    // the caret's text nodes moved with their paragraphs, so the same points still apply
    var nr = document.createRange();
    try {
      if (!doc.contains(sc) || !doc.contains(ec)) throw new Error("moved");
      nr.setStart(sc, Math.min(so, sc.nodeType === 3 ? sc.length : sc.childNodes.length));
      nr.setEnd(ec, Math.min(eo, ec.nodeType === 3 ? ec.length : ec.childNodes.length));
    } catch (e) {
      nr.selectNodeContents(first || doc);
      nr.collapse(false);
    }
    var s = window.getSelection();
    s.removeAllRanges();
    s.addRange(nr);
    afterEdit();
  }
  $("#tb-ul").addEventListener("click", function () { setList("ul"); });
  $("#tb-check").addEventListener("click", function () { setList("check"); });
  function toggleItem(li) {
    li.setAttribute("data-checked", li.getAttribute("data-checked") === "true" ? "false" : "true");
    markDirty();
  }
  doc.addEventListener("mousedown", function (e) {
    var li = e.target.closest && e.target.closest("ul.checklist > li");
    if (!li || !inDoc(li)) return;
    var r = li.getBoundingClientRect();
    var box = parseFloat(getComputedStyle(li).paddingLeft) || 26;
    if (e.clientX - r.left < box) { e.preventDefault(); toggleItem(li); }
  });

  /* ---------- menus in the toolbar (highlight colour, list type) ---------- */
  var openMenu = null;
  function closeMenus(focusBack) {
    if (!openMenu) return;
    openMenu.menu.hidden = true;
    openMenu.btn.setAttribute("aria-expanded", "false");
    if (focusBack) openMenu.btn.focus();
    openMenu = null;
    rowTarget = null;
  }
  function toggleMenu(btn, menu) {
    var was = openMenu && openMenu.menu === menu;
    closeMenus();
    if (was) return;
    menu.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    openMenu = { menu: menu, btn: btn };
    var first = menu.querySelector("button");
    if (first) first.focus({ preventScroll: true });
  }
  $("#tb-hl-menu").addEventListener("click", function () { toggleMenu(this, $("#menu-hl")); });
  $("#tb-list-menu").addEventListener("click", function () { toggleMenu(this, $("#menu-list")); });
  $("#menu-hl").addEventListener("mousedown", function (e) { e.preventDefault(); });
  $("#menu-list").addEventListener("mousedown", function (e) { e.preventDefault(); });
  $("#menu-hl").addEventListener("click", function (e) {
    var b = e.target.closest("[data-hl]");
    if (!b) return;
    closeMenus();
    if (b.dataset.hl !== "none") { hlColor = b.dataset.hl; $("#tb-hl-swatch").style.background = hlColor; }
    highlight(b.dataset.hl);
  });
  $("#menu-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-list]");
    if (!b) return;
    closeMenus();
    setList(b.dataset.list);
  });
  document.addEventListener("click", function (e) {
    if (openMenu && !openMenu.menu.contains(e.target) && !openMenu.btn.contains(e.target)) closeMenus();
  });
  document.addEventListener("keydown", function (e) {
    if (!openMenu) return;
    var items = $$("button", openMenu.menu), i = items.indexOf(document.activeElement);
    if (e.key === "Escape") { e.preventDefault(); var wasRow = openMenu.menu === rowMenu; closeMenus(true); if (!wasRow) restore(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    else if (e.key === "Tab") closeMenus();
  });

  /* ---------- links ---------- */
  var linkDlg = $("#nb-link-dialog"), linkText = $("#nb-link-text"), linkUrl = $("#nb-link-url"), linkErr = $("#nb-link-err");
  var editingLink = null;
  function safeUrl(raw) {
    var v = raw.trim();
    if (!v) return null;
    if (!/^[a-z][\w+.-]*:/i.test(v)) v = (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "mailto:" : "https://") + v;
    try {
      var u = new URL(v);
      return /^(https?|mailto):$/.test(u.protocol) ? u.href : null;
    } catch (e) { return null; }
  }
  function openLinkDialog() {
    var r = restore();
    editingLink = closestIn(r.startContainer, "a:not(.note-file)");
    linkText.value = editingLink ? editingLink.textContent : r.toString();
    linkUrl.value = editingLink ? editingLink.getAttribute("href") : "";
    linkErr.textContent = "";
    $("#nb-link-remove").hidden = !editingLink;
    linkDlg.showModal();
    (linkText.value ? linkUrl : linkText).focus();
  }
  $("#tb-link").addEventListener("click", openLinkDialog);
  $("#nb-link-cancel").addEventListener("click", function () { linkDlg.close(); });
  linkDlg.addEventListener("close", function () { if (loaded) restore(); });
  $("#nb-link-remove").addEventListener("click", function () {
    if (editingLink) {
      var a = editingLink;
      while (a.firstChild) a.parentNode.insertBefore(a.firstChild, a);
      a.remove();
      markDirty();
    }
    linkDlg.close();
  });
  $("#nb-link-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var url = safeUrl(linkUrl.value);
    if (!url) { linkErr.textContent = "Enter a web address (https://…) or an email address."; linkUrl.focus(); return; }
    var text = linkText.value.trim() || url.replace(/^mailto:/, "");
    linkDlg.close();
    var r = restore();
    if (editingLink) {
      editingLink.setAttribute("href", url);
      if (editingLink.textContent !== text) editingLink.textContent = text;
    } else if (!r.collapsed && r.toString() === linkText.value) {
      document.execCommand("createLink", false, url);
    } else {
      r.deleteContents();
      var a = el("a", { href: url, text: text });
      r.insertNode(a);
      var after = document.createRange();
      after.setStartAfter(a);
      after.collapse(true);
      var s = window.getSelection();
      s.removeAllRanges();
      s.addRange(after);
    }
    afterEdit();
  });

  /* ---------- files: images and attachments, kept in IndexedDB ---------- */
  var urls = {};
  function fileURL(id) {
    if (urls[id]) return Promise.resolve(urls[id]);
    return read("files", id).then(function (rec) {
      if (!rec || !rec.blob) return null;
      return (urls[id] = URL.createObjectURL(rec.blob));
    });
  }
  function hydrate(root) {
    $$("[data-file]", root).forEach(function (n) {
      var id = n.getAttribute("data-file");
      fileURL(id).catch(function () { return null; }).then(function (u) {
        if (!u) {
          n.classList.add("is-missing");
          if (n.tagName === "A") n.title = "This file is no longer stored in this browser.";
          return;
        }
        n.classList.remove("is-missing");
        if (n.tagName === "IMG") n.src = u;
        else { n.href = u; n.title = "Open " + (n.getAttribute("data-name") || "file"); }
      });
    });
  }
  function storeFile(file) {
    var id = "f-" + uid();
    var rec = { id: id, page: cur.page, name: file.name || "file", type: file.type || "", size: file.size, blob: file, added: Date.now() };
    return queue([{ store: "files", put: rec }]).then(function () {
      urls[id] = URL.createObjectURL(file);
      return rec;
    }, function (e) {
      delete mem.files[id];
      throw e;
    });
  }

  // the top-level block that holds a node (wrapping stray text in a paragraph)
  function topBlock(node) {
    var n = node;
    while (n && n.parentNode !== doc) n = n.parentNode;
    if (!n || n === doc) return null;
    if (n.nodeType === 3 || /^(SPAN|B|I|U|A|EM|STRONG|BR)$/.test(n.nodeName)) {
      var p = el("p");
      doc.insertBefore(p, n);
      p.appendChild(n);
      return p;
    }
    return n;
  }
  function isBlank(n) {
    return n && n.nodeType === 1 && !n.textContent.replace(/[​\s]/g, "") && !n.querySelector("img, figure, .note-file");
  }
  function caretAt(node, offset) {
    var r = document.createRange();
    r.setStart(node, offset || 0);
    r.collapse(true);
    var s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
    savedRange = r.cloneRange();
  }
  // puts a block (an image) where the caret is, splitting the paragraph there
  function insertBlock(node) {
    var r = restore();
    r.deleteContents();
    var top = r.startContainer === doc ? doc.childNodes[r.startOffset - 1] || null : topBlock(r.startContainer);
    if (r.startContainer === doc) {
      doc.insertBefore(node, doc.childNodes[r.startOffset] || null);
    } else if (!top) {
      doc.appendChild(node);
    } else {
      var tail = document.createRange();
      tail.setStart(r.startContainer, r.startOffset);
      tail.setEndAfter(top);
      var rest = tail.extractContents();
      top.after(node);
      node.after(rest);
      if (isBlank(top)) top.remove();
      var nx = node.nextSibling;
      if (nx && nx.nodeType === 1 && isBlank(nx) && !/^(UL|OL)$/.test(nx.nodeName)) nx.innerHTML = "<br>";
    }
    var next = node.nextSibling;
    if (!next || next.nodeType !== 1 || /^(FIGURE)$/.test(next.nodeName)) {
      next = el("p", null, [el("br")]);
      node.after(next);
    }
    caretAt(next, 0);
    next.scrollIntoView && next.scrollIntoView({ block: "nearest" });
    markDirty();
    updateToolbar();
  }
  function insertInline(node) {
    var r = restore();
    r.deleteContents();
    if (r.startContainer === doc) {
      var p = el("p");
      doc.insertBefore(p, doc.childNodes[r.startOffset] || null);
      r.setStart(p, 0);
      r.collapse(true);
    }
    r.insertNode(node);
    var space = document.createTextNode(" ");
    node.after(space);
    caretAt(space, 1);
    markDirty();
    updateToolbar();
  }

  function figure(rec, alt, caption, w, h) {
    var img = el("img", { "data-file": rec.id, alt: alt || "", src: urls[rec.id] });
    if (w && h) {
      var scale = Math.min(1, 640 / w);
      img.setAttribute("width", String(Math.round(w * scale)));
      img.setAttribute("height", String(Math.round(h * scale)));
    }
    var fig = el("figure", { class: "note-figure", contenteditable: "false" }, [img]);
    if (caption) fig.appendChild(el("figcaption", { contenteditable: "true", text: caption }));
    return fig;
  }

  // Image: choose a file or paste one, then give it alt text and a caption
  var imgDlg = $("#nb-image-dialog"), imgPrev = $("#nb-image-preview"), imgAlt = $("#nb-image-alt"), imgCap = $("#nb-image-cap");
  var imgJob = null;   // { file, url, w, h } when inserting, { figure } when editing
  function startImage(file) {
    if (!loaded) return;
    if (!file || !/^image\//.test(file.type)) { toast("“" + (file && file.name || "That file") + "” isn't an image. Use Attach for other files."); return; }
    if (file.size > MAX_IMAGE) { toast("“" + file.name + "” is " + fmtSize(file.size) + ". Images can be up to " + fmtSize(MAX_IMAGE) + "."); return; }
    var url = URL.createObjectURL(file);
    var probe = new Image();
    probe.onload = function () {
      imgJob = { file: file, url: url, w: probe.naturalWidth, h: probe.naturalHeight };
      imgPrev.src = url;
      imgPrev.hidden = false;
      imgAlt.value = (file.name || "").replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/^image$/i, "").trim();
      imgCap.value = "";
      $("#nb-image-dialog-h").textContent = "Insert image";
      $("#nb-image-ok").textContent = "Insert";
      $("#nb-image-remove").hidden = true;
      imgDlg.showModal();
      imgAlt.focus();
      imgAlt.select();
    };
    probe.onerror = function () { URL.revokeObjectURL(url); toast("“" + (file.name || "That image") + "” couldn't be read as an image."); };
    probe.src = url;
  }
  function editImage(fig) {
    var img = fig.querySelector("img"), cap = fig.querySelector("figcaption");
    imgJob = { figure: fig };
    imgPrev.src = img.currentSrc || img.src || "";
    imgPrev.hidden = !imgPrev.src;
    imgAlt.value = img.getAttribute("alt") || "";
    imgCap.value = cap ? cap.textContent : "";
    $("#nb-image-dialog-h").textContent = "Image details";
    $("#nb-image-ok").textContent = "Save";
    $("#nb-image-remove").hidden = false;
    imgDlg.showModal();
    imgAlt.focus();
  }
  $("#nb-image-cancel").addEventListener("click", function () { imgDlg.close(); });
  imgDlg.addEventListener("close", function () {
    if (imgJob && imgJob.url) URL.revokeObjectURL(imgJob.url);
    imgJob = null;
    imgPrev.removeAttribute("src");
    if (loaded) restore();
  });
  $("#nb-image-remove").addEventListener("click", function () {
    if (imgJob && imgJob.figure) {
      var fig = imgJob.figure, next = fig.nextSibling;
      fig.remove();
      if (next && next.nodeType === 1) caretAt(next, 0);
      markDirty();
    }
    imgDlg.close();
  });
  $("#nb-image-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var job = imgJob, alt = imgAlt.value.trim(), cap = imgCap.value.trim();
    if (!job) { imgDlg.close(); return; }
    if (job.figure) {
      var fig = job.figure, c = fig.querySelector("figcaption");
      fig.querySelector("img").setAttribute("alt", alt);
      if (cap) { if (!c) { c = el("figcaption", { contenteditable: "true" }); fig.appendChild(c); } c.textContent = cap; }
      else if (c) c.remove();
      imgDlg.close();
      markDirty();
      return;
    }
    var pageAtStart = cur.page;
    imgDlg.close();
    storeFile(job.file).then(function (rec) {
      if (cur.page !== pageAtStart || !loaded) { toast("The image was saved, but the page changed before it could be placed."); return; }
      var probeW = job.w, probeH = job.h;
      insertBlock(figure(rec, alt, cap, probeW, probeH));
    }, function (err) {
      toast("Couldn't save the image “" + job.file.name + "”: " + errText(err));
    });
  });
  $("#tb-image").addEventListener("click", function () { restore(); $("#nb-image-file").click(); });
  $("#nb-image-file").addEventListener("change", function () {
    var f = this.files && this.files[0];
    this.value = "";
    if (f) startImage(f);
  });
  doc.addEventListener("click", function (e) {
    var fig = e.target.closest && e.target.closest("figure.note-figure");
    $$(".note-figure.is-selected", doc).forEach(function (f) { if (f !== fig) f.classList.remove("is-selected"); });
    if (fig && e.target.tagName === "IMG") { fig.classList.add("is-selected"); }
  });
  doc.addEventListener("dblclick", function (e) {
    var fig = e.target.closest && e.target.closest("figure.note-figure");
    if (fig && e.target.tagName === "IMG") editImage(fig);
  });

  // Attach: any file, as a named link that opens or downloads it
  function attach(file) {
    if (!loaded) return;
    if (!file) return;
    if (!file.size) { toast("“" + file.name + "” is empty, so it wasn't attached."); return; }
    if (file.size > MAX_FILE) { toast("“" + file.name + "” is " + fmtSize(file.size) + ". Attachments can be up to " + fmtSize(MAX_FILE) + "."); return; }
    restore();
    var pageAtStart = cur.page;
    storeFile(file).then(function (rec) {
      if (cur.page !== pageAtStart || !loaded) { toast("The file was saved, but the page changed before it could be placed."); return; }
      var a = el("a", {
        class: "note-file", contenteditable: "false", href: urls[rec.id], "data-file": rec.id,
        "data-name": rec.name, "data-type": rec.type, "data-size": String(rec.size), title: "Open " + rec.name
      }, [rec.name, " ", el("span", { class: "note-file__size", text: fmtSize(rec.size) })]);
      insertInline(a);
    }, function (err) {
      toast("Couldn't attach “" + file.name + "”: " + errText(err));
    });
  }
  $("#tb-attach").addEventListener("click", function () { restore(); $("#nb-attach-file").click(); });
  $("#nb-attach-file").addEventListener("change", function () {
    var f = this.files && this.files[0];
    this.value = "";
    if (f) attach(f);
  });
  // opening: PDFs, images and text open in a new tab; anything else downloads
  function openFile(a) {
    var id = a.getAttribute("data-file"), name = a.getAttribute("data-name") || "file", type = a.getAttribute("data-type") || "";
    fileURL(id).then(function (u) {
      if (!u) { toast("“" + name + "” is no longer stored in this browser."); return; }
      if (/^(application\/pdf|image\/|text\/|audio\/|video\/)/.test(type)) {
        var w = window.open(u, "_blank");
        if (w) return;
      }
      var d = el("a", { href: u, download: name });
      document.body.appendChild(d);
      d.click();
      d.remove();
    }, function (e) { toast("Couldn't open “" + name + "”: " + errText(e)); });
  }
  doc.addEventListener("click", function (e) {
    var f = e.target.closest && e.target.closest("a.note-file");
    if (f && inDoc(f)) { e.preventDefault(); openFile(f); return; }
    var a = e.target.closest && e.target.closest("a[href]");
    if (a && inDoc(a) && (e.metaKey || e.ctrlKey)) { e.preventDefault(); window.open(a.href, "_blank", "noopener"); }
  });
  doc.addEventListener("mouseover", function (e) {
    var a = e.target.closest && e.target.closest("a[href]:not(.note-file)");
    if (a && !a.title) a.title = a.href + " (" + (/Mac/.test(navigator.platform) ? "⌘" : "Ctrl") + "-click to open)";
  });

  /* ---------- typing, pasting and dropping ---------- */
  doc.addEventListener("input", function () {
    if (!doc.firstChild) doc.innerHTML = "<p><br></p>";
    markDirty();
  });
  doc.addEventListener("keydown", function (e) {
    var mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); openLinkDialog(); }
    else if (mod && e.key === "Enter") {
      var li = closestIn(selNode(), "ul.checklist > li");
      if (li) { e.preventDefault(); toggleItem(li); }
    } else if (e.key === "Tab" && closestIn(selNode(), "li")) {
      e.preventDefault();
      exec(e.shiftKey ? "outdent" : "indent");
    }
  });
  doc.addEventListener("paste", function (e) {
    var cd = e.clipboardData;
    if (!cd || !loaded) return;
    var files = Array.prototype.slice.call(cd.files || []);
    if (!files.length && cd.items) Array.prototype.forEach.call(cd.items, function (it) { if (it.kind === "file") { var f = it.getAsFile(); if (f) files.push(f); } });
    var image = files.filter(function (f) { return /^image\//.test(f.type); })[0];
    if (image) { e.preventDefault(); afterSelection(); startImage(image); return; }
    if (files.length) { e.preventDefault(); afterSelection(); attach(files[0]); return; }
    var html = cd.getData("text/html");
    if (html) { e.preventDefault(); document.execCommand("insertHTML", false, sanitize(html, false)); return; }
    var text = cd.getData("text/plain");
    if (text) { e.preventDefault(); document.execCommand("insertText", false, text); }
  });
  function afterSelection() {
    var s = window.getSelection();
    if (s.rangeCount && inDoc(s.getRangeAt(0).commonAncestorContainer)) savedRange = s.getRangeAt(0).cloneRange();
  }
  doc.addEventListener("dragover", function (e) {
    if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], "Files") >= 0) e.preventDefault();
  });
  doc.addEventListener("drop", function (e) {
    var files = e.dataTransfer && e.dataTransfer.files;
    if (!files || !files.length || !loaded) return;
    e.preventDefault();
    var r = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
    if (r && inDoc(r.startContainer)) savedRange = r;
    var f = files[0];
    if (/^image\//.test(f.type)) startImage(f); else attach(f);
  });

  /* ---------- cleaning HTML: pasted content, and each page as it loads ---------- */
  var KEEP = { P: 1, DIV: 1, BR: 1, H2: 1, H3: 1, H4: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, SPAN: 1, MARK: 1, A: 1, UL: 1, OL: 1, LI: 1, BLOCKQUOTE: 1, CODE: 1, PRE: 1, SUB: 1, SUP: 1, HR: 1, FIGURE: 1, FIGCAPTION: 1, IMG: 1, FONT: 1 };
  var DROP = /^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|META|LINK|TITLE|HEAD|TEMPLATE|NOSCRIPT|SVG|MATH|FORM|INPUT|BUTTON|SELECT|TEXTAREA|CANVAS|VIDEO|AUDIO|DIALOG)$/;
  var RENAME = { H1: "H2", H5: "H4", H6: "H4" };
  var STYLE_TRUSTED = ["font-family", "font-size", "font-weight", "font-style", "text-decoration", "text-decoration-line", "background-color", "color"];
  var STYLE_PASTE = ["font-weight", "font-style", "text-decoration", "text-decoration-line"];
  function sanitize(html, trusted) {
    var t = document.createElement("template");
    t.innerHTML = html;
    clean(t.content, trusted);
    var d = document.createElement("div");
    d.appendChild(t.content);
    return d.innerHTML;
  }
  function unwrap(n) { while (n.firstChild) n.parentNode.insertBefore(n.firstChild, n); n.remove(); }
  function clean(root, trusted) {
    Array.prototype.slice.call(root.childNodes).forEach(function (n) {
      if (n.nodeType === 3) return;
      if (n.nodeType !== 1 || DROP.test(n.nodeName)) { n.remove(); return; }
      if (RENAME[n.nodeName]) {
        var r = document.createElement(RENAME[n.nodeName]);
        while (n.firstChild) r.appendChild(n.firstChild);
        n.replaceWith(r);
        n = r;
      }
      clean(n, trusted);
      var tag = n.nodeName;
      if (!KEEP[tag] || (!trusted && /^(IMG|FIGURE|FIGCAPTION|FONT)$/.test(tag))) {
        if (tag === "IMG") n.remove(); else unwrap(n);
        return;
      }
      Array.prototype.slice.call(n.attributes).forEach(function (a) {
        var name = a.name, v = a.value, keep = false;
        if (name === "href" && tag === "A") keep = !!safeUrl(v) && !/^\s*javascript:/i.test(v);
        else if (name === "style") {
          var allow = trusted ? STYLE_TRUSTED : STYLE_PASTE, out = [];
          allow.forEach(function (p) { var val = n.style.getPropertyValue(p); if (val && !/url\(|expression/i.test(val)) out.push(p + ": " + val); });
          if (out.length) { n.setAttribute("style", out.join("; ")); return; }
        } else if (trusted) {
          if (name === "class") {
            var cls = v.split(/\s+/).filter(function (c) { return /^(note-[\w-]+|checklist)$/.test(c); });
            if (cls.length) { n.setAttribute("class", cls.join(" ")); return; }
          } else if (/^data-(file|name|type|size|checked)$/.test(name)) keep = true;
          else if (name === "contenteditable") keep = /^(FIGURE|FIGCAPTION|A)$/.test(tag) && /^(true|false)$/.test(v);
          else if (/^(alt|width|height)$/.test(name)) keep = tag === "IMG";
          else if (name === "title") keep = true;
          else if (name === "size" && tag === "FONT") keep = true;
        }
        if (!keep) n.removeAttribute(name);
      });
      if (tag === "A" && !n.hasAttribute("href") && !n.hasAttribute("data-file")) unwrap(n);
    });
  }

  /* =====================================================================
     5. Search: titles and text across every unit
     ===================================================================== */
  var qEl = $("#nb-q"), resultsEl = $("#nb-results"), results = [], active = -1, qTimer = 0;
  function norm(s) { return (s || "").toLowerCase(); }
  function runSearch() {
    flushNow();
    var q = qEl.value.trim();
    results = [];
    active = -1;
    if (!q) { closeResults(); return; }
    var nq = norm(q);
    units.forEach(function (u) {
      sectionsOf(u.id).forEach(function (s) {
        s.pages.forEach(function (p) {
          var info = search[p.id] || { title: p.title, text: "" };
          var title = p.title || info.title || "";
          var inTitle = norm(title).indexOf(nq) >= 0, at = norm(info.text).indexOf(nq);
          if (inTitle || at >= 0) results.push({ unit: u, section: s, page: p, title: title, text: info.text, at: at, rank: inTitle ? 0 : 1 });
        });
      });
    });
    results.sort(function (a, b) { return a.rank - b.rank; });
    results = results.slice(0, 40);
    resultsEl.textContent = "";
    if (!results.length) resultsEl.appendChild(el("p", { class: "nb-results__none", text: "No pages match “" + q + "”." }));
    results.forEach(function (r, i) {
      var snip = null;
      if (r.at >= 0) {
        var start = Math.max(0, r.at - 36), end = Math.min(r.text.length, r.at + q.length + 60);
        snip = el("span", { class: "nb-result__snip" }, [
          (start ? "…" : "") + r.text.slice(start, r.at),
          el("mark", { text: r.text.slice(r.at, r.at + q.length) }),
          r.text.slice(r.at + q.length, end) + (end < r.text.length ? "…" : "")
        ]);
      }
      resultsEl.appendChild(el("div", { class: "nb-result", role: "option", id: "nb-r-" + i, "aria-selected": "false", "data-i": String(i) }, [
        el("span", { class: "nb-result__title", text: r.title || "Untitled page" }),
        el("span", { class: "nb-result__where", text: r.unit.name + " › " + r.section.name }),
        snip
      ]));
    });
    resultsEl.hidden = false;
    qEl.setAttribute("aria-expanded", "true");
  }
  function closeResults() {
    resultsEl.hidden = true;
    qEl.setAttribute("aria-expanded", "false");
    qEl.removeAttribute("aria-activedescendant");
    active = -1;
  }
  function setActive(i) {
    $$(".nb-result", resultsEl).forEach(function (n, j) { n.setAttribute("aria-selected", j === i ? "true" : "false"); });
    active = i;
    var n = $("#nb-r-" + i);
    if (n) { qEl.setAttribute("aria-activedescendant", n.id); n.scrollIntoView({ block: "nearest" }); }
  }
  function openResult(i) {
    var r = results[i];
    if (!r) return;
    var q = qEl.value.trim();
    closeResults();
    closeFoldsOnPhone();
    selectUnit(r.unit.id, { section: r.section.id, page: r.page.id }).then(function () { if (cur.page === r.page.id) showMatch(q); });
  }
  // selects the first match in the opened page
  function showMatch(q) {
    var nq = norm(q), walker = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT), n;
    while ((n = walker.nextNode())) {
      var i = norm(n.data).indexOf(nq);
      if (i >= 0) {
        doc.focus({ preventScroll: true });
        var r = document.createRange();
        r.setStart(n, i);
        r.setEnd(n, i + q.length);
        var s = window.getSelection();
        s.removeAllRanges();
        s.addRange(r);
        savedRange = r.cloneRange();
        var host = n.parentNode;
        if (host.scrollIntoView) host.scrollIntoView({ block: "center" });
        return;
      }
    }
    titleEl.focus();
  }
  qEl.addEventListener("input", function () { clearTimeout(qTimer); qTimer = setTimeout(runSearch, 120); });
  qEl.addEventListener("focus", function () { if (qEl.value.trim()) runSearch(); });
  qEl.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); if (resultsEl.hidden) runSearch(); if (results.length) setActive(Math.min(active + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (results.length) setActive(Math.max(active - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); clearTimeout(qTimer); if (resultsEl.hidden || !results.length) runSearch(); openResult(active >= 0 ? active : 0); }
    else if (e.key === "Escape") { if (!resultsEl.hidden) { e.preventDefault(); closeResults(); } }
  });
  resultsEl.addEventListener("mousedown", function (e) { e.preventDefault(); });
  resultsEl.addEventListener("click", function (e) {
    var r = e.target.closest("[data-i]");
    if (r) openResult(+r.dataset.i);
  });
  document.addEventListener("click", function (e) { if (!e.target.closest(".nb-search")) closeResults(); });

  /* =====================================================================
     6. Start: open the database, seed it once, open the unit asked for
     ===================================================================== */
  function start() {
    var asked = new URLSearchParams(location.search).get("unit");
    var ids = units.map(function (u) { return u.id; });
    var id = ids.indexOf(asked) >= 0 ? asked : ids.indexOf(view.unit) >= 0 ? view.unit : ids[0];
    if (asked && ids.indexOf(asked) >= 0) history.replaceState(null, "", location.pathname);
    if (id) selectUnit(id);
    else { render(); openPage(null); }
  }
  openDB().then(function (d) { db = d; }, function (e) { dbError = e; })
    .then(function () { return db ? read("meta", "tree") : null; })
    .then(function (saved) {
      if (saved && saved.units) {
        tree = saved;
        return readAll("pages").then(function (pages) {
          pages.forEach(function (p) { search[p.id] = { title: p.title, text: p.text || "" }; });
        });
      }
      var s = seed();
      tree = s.tree;
      s.pages.forEach(function (p) { search[p.id] = { title: p.title, text: p.text }; });
      saveUnits();
      return queue(s.pages.map(function (p) { return { store: "pages", put: p }; }).concat([{ store: "meta", put: treeCopy() }])).catch(function () { /* shown in the status */ });
    })
    .catch(function (e) { lastError = e; showStatus(); })
    .then(function () {
      units.forEach(function (u) { sectionsOf(u.id); });
      if (dbError) { lastError = dbError; showStatus(); toast(errText(dbError) + " Notes will last only until this tab closes."); }
      start();
    });
})();
