/* =====================================================================
   Komorebi — Study Notes · Export as PDF
   Lays the chosen pages (this page, its section or its whole unit) out as
   a clean document and opens the browser's print dialog, where "Save as
   PDF" writes the file to any folder. ⌘P does the same for this page.
   ===================================================================== */
(function () {
  "use strict";

  var NB = window.NB;
  if (!NB || !NB.ui) return;
  var ui = NB.ui, el = NB.el, $$ = NB.$$;
  var SVG_NS = "http://www.w3.org/2000/svg";
  var PRINT_W = 680;   // the printable width of A4 or Letter at 15 mm margins, in CSS pixels
  var busy = false;

  function cleanInk(markup) {
    if (!markup) return "";
    var t = document.createElement("template");
    t.innerHTML = NB.sanitize('<svg xmlns="' + SVG_NS + '">' + markup + "</svg>", true);
    var s = t.content.querySelector("svg");
    return s ? s.innerHTML : "";
  }
  // one exported page: its title, the note and its drawing
  function pageBlock(title, html, ink, live) {
    var sec = el("section", { class: "nb-pp" });
    sec.appendChild(el("h1", { class: "nb-pp__title", text: title || "Untitled page" }));
    var body = el("div", { class: "nb-doc nb-pp__doc" });
    if (live) body.appendChild(live);
    else body.innerHTML = NB.sanitize(html || "", true);
    sec.appendChild(body);
    var drawing = cleanInk(ink);
    if (drawing) {
      var svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("class", "nb-pp__ink");
      svg.innerHTML = drawing;
      sec.appendChild(svg);
    }
    return sec;
  }
  // the page that is open, exactly as it stands (even unsaved)
  function currentBlock() {
    var frag = document.createDocumentFragment();
    var clone = NB.doc.cloneNode(true);
    $$("[data-live]", clone).forEach(function (n) { n.remove(); });
    $$("[class]", clone).forEach(function (n) {
      Array.prototype.slice.call(n.classList).forEach(function (c) { if (/^is-(selected|cropping|moving|picked)$/.test(c)) n.classList.remove(c); });
    });
    $$("[contenteditable]", clone).forEach(function (n) { n.removeAttribute("contenteditable"); });
    while (clone.firstChild) frag.appendChild(clone.firstChild);
    return pageBlock(NB.titleEl.value.trim(), null, NB.getMeta("ink"), frag);
  }

  function pagesFor(scope) {
    var cur = NB.cur;
    return NB.listPages().filter(function (p) {
      return scope === "unit" ? p.unit === cur.unit : p.section === cur.section;
    });
  }
  function waitForPictures(root) {
    var imgs = $$("img", root).filter(function (i) { return !i.complete; });
    var all = Promise.all(imgs.map(function (i) {
      return new Promise(function (res) { i.addEventListener("load", res, { once: true }); i.addEventListener("error", res, { once: true }); });
    }));
    // a picture that never arrives shouldn't hold the export up
    return Promise.race([all, new Promise(function (res) { setTimeout(res, 4000); })]);
  }

  function exportPdf(scope) {
    if (busy || !NB.loaded) { if (!NB.loaded) NB.toast("Open a page to export it."); return; }
    busy = true;
    var cur = NB.cur, name;
    if (scope === "page") name = NB.titleEl.value.trim() || "Untitled page";
    else if (scope === "section") name = NB.sectionName(cur.section) || "Section";
    else name = NB.unitName(cur.unit) || "Notes";

    var host = el("div", { id: "nb-print", class: "nb-print", "aria-hidden": "true" });
    var w = parseFloat(getComputedStyle(NB.pageWrap).width) || PRINT_W;
    host.style.setProperty("--nb-print-w", Math.round(w) + "px");
    host.style.setProperty("--nb-print-zoom", String(Math.min(1, PRINT_W / w)));

    var job;
    if (scope === "page") {
      host.appendChild(currentBlock());
      job = Promise.resolve();
    } else {
      if (NB.flushNow) NB.flushNow();
      var list = pagesFor(scope);
      if (!list.length) { busy = false; NB.toast("There are no pages here to export."); return; }
      job = Promise.all(list.map(function (p) {
        if (p.id === cur.page) return Promise.resolve(currentBlock());
        return NB.readPage(p.id).then(function (rec) {
          return pageBlock(rec ? rec.title : p.title, rec ? rec.html : "", rec && rec.meta ? rec.meta.ink : null);
        }, function () { return pageBlock(p.title, "", null); });
      })).then(function (blocks) {
        if (scope === "unit") host.appendChild(el("p", { class: "nb-pp__unit", text: name }));
        var lastSection = null;
        blocks.forEach(function (b, i) {
          if (scope === "unit" && list[i].section !== lastSection) {
            lastSection = list[i].section;
            b.insertBefore(el("p", { class: "nb-pp__section", text: list[i].sectionName }), b.firstChild);
          }
          host.appendChild(b);
        });
        NB.hydrate(host);
      });
    }

    job.then(function () {
      document.body.appendChild(host);
      return waitForPictures(host);
    }).then(function () {
      var title = document.title, dark = document.body.classList.contains("nb-dark");
      // the browser offers the tab's title as the file name
      document.title = name.replace(/[\\/:*?"<>|]+/g, "-");
      document.body.classList.add("nb-printing");
      document.body.classList.remove("nb-dark");
      var done = false;
      function cleanup() {
        if (done) return;
        done = true;
        document.title = title;
        document.body.classList.remove("nb-printing");
        if (dark) document.body.classList.add("nb-dark");
        host.remove();
        busy = false;
      }
      window.addEventListener("afterprint", cleanup, { once: true });
      NB.toast("Choose “Save as PDF” as the destination, then pick a folder.");
      setTimeout(function () {
        window.print();
        // print() returns once the dialog closes; tidy up even where afterprint never comes
        setTimeout(cleanup, 1000);
      }, 60);
    }).catch(function (e) {
      host.remove();
      busy = false;
      NB.toast("Couldn't prepare the PDF: " + NB.errText(e));
    });
  }

  ui.tool("view", "export", {
    id: "exportPdf", label: "Export as PDF", icon: "pdf", type: "split", keys: "Mod+P", prio: 1, menuLabel: "Export options",
    hint: "Saves this page as a PDF in a folder you choose",
    run: function () { exportPdf("page"); },
    menu: function () {
      return [
        { header: "Export as PDF" },
        { label: "This page", icon: "pdf", keys: "Mod+P", run: function () { exportPdf("page"); } },
        { label: "This section", icon: "pages", run: function () { exportPdf("section"); } },
        { label: "This whole unit", icon: "sections", run: function () { exportPdf("unit"); } }
      ];
    }
  });
  ui.shortcut("Mod+P", function () { exportPdf("page"); }, { anywhere: true });

  NB.exportPdf = exportPdf;
})();
