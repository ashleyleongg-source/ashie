/* =====================================================================
   Komorebi — Study Notes · Insert tab, plus the Table and Picture tabs
   that appear while a table or a picture is selected.
   Equations use KaTeX and code blocks use highlight.js, both loaded from
   jsDelivr the first time a page needs them; without a connection the
   LaTeX source and plain code are shown instead.
   ===================================================================== */
(function () {
  "use strict";

  var NB = window.NB;
  if (!NB || !NB.ui) return;
  var ui = NB.ui, el = NB.el, $ = NB.$, $$ = NB.$$, doc = NB.doc;
  var KATEX = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/";
  var HLJS = "https://cdn.jsdelivr.net/gh/highlightjs/cdn-release@11.9.0/build/highlight.min.js";
  var SVG_NS = "http://www.w3.org/2000/svg";

  function here() { return NB.home ? NB.home.caretEl() : (NB.selNode() || doc); }
  function blockWithCaret(node) {
    NB.insertBlock(node);
    var p = node.querySelector("p, td, th");
    if (p) NB.caretAt(p, 0);
    NB.queueToolbar();
  }

  /* =====================================================================
     Tables
     ===================================================================== */
  function makeTable(rows, cols, header) {
    var t = el("table", { class: "note-table" }), body = el("tbody");
    for (var r = 0; r < rows; r++) {
      var tr = el("tr");
      for (var c = 0; c < cols; c++) tr.appendChild(el(header && r === 0 ? "th" : "td", null, [el("br")]));
      body.appendChild(tr);
    }
    t.appendChild(body);
    return t;
  }
  function tablePicker(close) {
    var wrap = el("div", { class: "nb-grid-pick" });
    var label = el("p", { class: "nb-grid-pick__label", text: "Insert table" });
    var grid = el("div", { class: "nb-grid-pick__grid", role: "grid", "aria-label": "Table size" });
    var R = 8, C = 8;
    function mark(rr, cc) {
      $$("button", grid).forEach(function (b) { b.classList.toggle("is-on", +b.dataset.r <= rr && +b.dataset.c <= cc); });
      label.textContent = rr && cc ? cc + " × " + rr + " table" : "Insert table";
    }
    for (var r = 1; r <= R; r++) for (var c = 1; c <= C; c++) {
      grid.appendChild(el("button", { type: "button", "data-r": String(r), "data-c": String(c), "aria-label": c + " columns by " + r + " rows" }));
    }
    grid.addEventListener("mouseover", function (e) { var b = e.target.closest("button"); if (b) mark(+b.dataset.r, +b.dataset.c); });
    grid.addEventListener("focusin", function (e) { var b = e.target.closest("button"); if (b) mark(+b.dataset.r, +b.dataset.c); });
    grid.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      close();
      insertTable(+b.dataset.r, +b.dataset.c);
    });
    wrap.appendChild(label);
    wrap.appendChild(grid);
    return wrap;
  }
  function insertTable(rows, cols) {
    var t = makeTable(rows, cols, rows > 1);
    NB.insertBlock(t);
    NB.caretAt(t.querySelector("th, td"), 0);
    NB.queueToolbar();
  }
  ui.tool("insert", "tables", { id: "table", label: "Table", icon: "table", type: "menu", prio: 1, menu: function (close) { return tablePicker(close); } });

  function cellHere() { return NB.closestIn(here(), "td, th"); }
  function tableHere() { return NB.closestIn(here(), "table"); }
  function rowsOf(t) { return $$("tr", t).filter(function (tr) { return tr.closest("table") === t; }); }
  function tableEdit(fn) {
    var cell = cellHere();
    if (!cell) return;
    NB.checkpoint();
    var focus = fn(cell, cell.closest("tr"), cell.closest("table"));
    if (focus && NB.inDoc(focus)) NB.caretAt(focus, 0);
    NB.afterEdit();
  }
  function addRow(after) {
    tableEdit(function (cell, tr) {
      var nr = el("tr");
      Array.prototype.forEach.call(tr.children, function () { nr.appendChild(el("td", null, [el("br")])); });
      if (after) tr.after(nr); else tr.before(nr);
      return nr.children[cell.cellIndex] || nr.firstChild;
    });
  }
  function addCol(after) {
    tableEdit(function (cell, tr, t) {
      var i = cell.cellIndex, focus = null;
      rowsOf(t).forEach(function (row) {
        var ref = row.children[i] || row.lastElementChild;
        var nc = el(ref && ref.tagName === "TH" ? "th" : "td", null, [el("br")]);
        if (!ref) row.appendChild(nc); else if (after) ref.after(nc); else ref.before(nc);
        if (row === tr) focus = nc;
      });
      return focus;
    });
  }
  function removeTable(t) {
    var p = el("p", null, [el("br")]);
    t.replaceWith(p);
    return p;
  }
  function delRow() {
    tableEdit(function (cell, tr, t) {
      if (rowsOf(t).length <= 1) return removeTable(t);
      var next = tr.nextElementSibling || tr.previousElementSibling, i = cell.cellIndex;
      tr.remove();
      return next && (next.children[i] || next.firstChild);
    });
  }
  function delCol() {
    tableEdit(function (cell, tr, t) {
      var i = cell.cellIndex;
      if (tr.children.length <= 1) return removeTable(t);
      rowsOf(t).forEach(function (row) { if (row.children[i]) row.children[i].remove(); });
      return tr.children[Math.min(i, tr.children.length - 1)];
    });
  }
  function toggleHeader() {
    tableEdit(function (cell, tr, t) {
      var first = rowsOf(t)[0], isHead = first && !first.querySelector("td");
      Array.prototype.slice.call(first.children).forEach(function (c) {
        var n = el(isHead ? "td" : "th");
        while (c.firstChild) n.appendChild(c.firstChild);
        if (c.getAttribute("style")) n.setAttribute("style", c.getAttribute("style"));
        c.replaceWith(n);
      });
      return first.children[0];
    });
  }
  function hasHeader() { var t = tableHere(), f = t && rowsOf(t)[0]; return !!f && !f.querySelector("td"); }
  ui.tab("table", "Table", { when: function () { return !!NB.loaded && !!tableHere(); }, parent: "insert" });
  ui.tool("table", "rows", { id: "rowAbove", label: "Insert row above", icon: "rowAbove", prio: 1, run: function () { addRow(false); } });
  ui.tool("table", "rows", { id: "rowBelow", label: "Insert row below", icon: "rowBelow", prio: 1, run: function () { addRow(true); } });
  ui.tool("table", "rows", { id: "colLeft", label: "Insert column left", icon: "colLeft", prio: 1, run: function () { addCol(false); } });
  ui.tool("table", "rows", { id: "colRight", label: "Insert column right", icon: "colRight", prio: 1, run: function () { addCol(true); } });
  ui.tool("table", "delete", { id: "delRow", label: "Delete row", icon: "delRow", prio: 2, run: delRow });
  ui.tool("table", "delete", { id: "delCol", label: "Delete column", icon: "delCol", prio: 2, run: delCol });
  ui.tool("table", "delete", { id: "delTable", label: "Delete table", icon: "trash", prio: 2, run: function () { tableEdit(function (c, tr, t) { return removeTable(t); }); } });
  ui.tool("table", "look", { id: "headerRow", label: "Header row", icon: "header", type: "toggle", prio: 2, run: toggleHeader, pressed: hasHeader });
  ui.tool("table", "look", {
    id: "shading", label: "Cell shading", icon: "bucket", type: "menu", prio: 2,
    menu: function (close) {
      return ui.swatches({
        colors: NB.home ? NB.home.HL_COLOURS : [], none: "No shading", label: "Cell shading",
        pick: function (c) {
          close();
          tableEdit(function (cell) {
            var r = NB.savedRange;
            $$("td, th", cell.closest("table")).filter(function (x) { return r && !r.collapsed ? r.intersectsNode(x) : x === cell; }).forEach(function (x) {
              if (c === "none") x.style.removeProperty("background-color"); else x.style.backgroundColor = c;
              if (!x.getAttribute("style")) x.removeAttribute("style");
            });
            return null;
          });
        }
      });
    }
  });
  // Tab moves between cells; Tab in the last cell adds a row
  doc.addEventListener("keydown", function (e) {
    if (e.key !== "Tab" || e.metaKey || e.ctrlKey || e.altKey) return;
    var cell = NB.closestIn(NB.selNode(), "td, th");
    if (!cell || NB.closestIn(NB.selNode(), "li")) return;
    e.preventDefault();
    var t = cell.closest("table"), cells = $$("td, th", t).filter(function (c) { return c.closest("table") === t; });
    var i = cells.indexOf(cell) + (e.shiftKey ? -1 : 1);
    if (i >= cells.length) { addRow(true); return; }
    if (i < 0) return;
    var r = document.createRange();
    r.selectNodeContents(cells[i]);
    var s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
    NB.savedRange = r.cloneRange();
  }, true);

  /* =====================================================================
     Pictures: insert, size, align, wrap, resize, move and crop by dragging
     ===================================================================== */
  function chooseImage() { NB.restore(); $("#nb-image-file").click(); }
  function imageFromClipboard() {
    NB.restore();
    var cb = navigator.clipboard, help = "Your browser didn't allow reading the clipboard. Press " + ui.keyText("Mod+V") + " in the note instead.";
    if (!cb || !cb.read) { NB.toast(help); return; }
    cb.read().then(function (items) {
      for (var i = 0; i < items.length; i++) {
        var type = items[i].types.filter(function (t) { return /^image\//.test(t); })[0];
        if (type) return items[i].getType(type).then(function (b) { NB.startImage(new File([b], "Pasted image." + type.split("/")[1], { type: type })); });
      }
      NB.toast("There's no picture on the clipboard.");
    }).catch(function () { NB.toast(help); });
  }
  ui.tool("insert", "media", {
    id: "picture", label: "Picture", icon: "image", type: "split", prio: 1, menuLabel: "Picture options",
    run: chooseImage,
    menu: function () {
      return [
        { label: "From a file…", icon: "image", run: chooseImage },
        { label: "From the clipboard", icon: "paste", run: imageFromClipboard },
        { note: "You can also paste or drag a picture into the note." }
      ];
    }
  });
  ui.tool("insert", "media", { id: "file", label: "Attach file", icon: "clip", prio: 2, run: function () { NB.restore(); $("#nb-attach-file").click(); } });

  function figSelected() { return $(".note-figure.is-selected", doc); }
  function figEdit(fn) {
    var f = figSelected();
    if (!f) return;
    NB.checkpoint();
    fn(f);
    NB.markDirty();
    placeHandle();
    ui.refresh();
  }
  function clearFigClasses(f) {
    Array.prototype.slice.call(f.classList).forEach(function (c) { if (c.indexOf("note-figure--") === 0) f.classList.remove(c); });
  }
  ui.tab("picture", "Picture", { when: function () { return !!NB.loaded && !!figSelected(); }, parent: "insert" });
  ui.tool("picture", "size", {
    id: "picSize", label: "Size", icon: "resize", type: "menu", prio: 1,
    menu: function () {
      var f = figSelected(), w = f && f.style.width;
      return [["25%", "Small (25%)"], ["50%", "Medium (50%)"], ["75%", "Large (75%)"], ["100%", "Full width"], ["", "Original size"]].map(function (s) {
        return {
          label: s[1], checked: (w || "") === s[0],
          run: function () { figEdit(function (f) { if (s[0]) f.style.width = s[0]; else f.style.removeProperty("width"); if (!f.getAttribute("style")) f.removeAttribute("style"); }); }
        };
      });
    }
  });
  [["left", "Align left", "imgLeft"], ["center", "Centre", "imgCenter"], ["right", "Align right", "imgRight"]].forEach(function (a) {
    ui.tool("picture", "align", {
      id: "pic-" + a[0], label: a[1], icon: a[2], type: "toggle", prio: 1,
      run: function () { figEdit(function (f) { clearFigClasses(f); if (a[0] !== "left") f.classList.add("note-figure--" + a[0]); }); },
      pressed: function () {
        var f = figSelected();
        if (!f || /wrap-/.test(f.className)) return false;
        return a[0] === "left" ? !/note-figure--(center|right)/.test(f.className) : f.classList.contains("note-figure--" + a[0]);
      }
    });
  });
  ui.tool("picture", "align", {
    id: "picWrap", label: "Wrap text", icon: "alignJustify", type: "menu", prio: 2,
    menu: function () {
      var f = figSelected();
      return [["", "In line with text"], ["left", "Picture left, text beside it"], ["right", "Picture right, text beside it"]].map(function (w) {
        return {
          label: w[1], checked: f ? (w[0] ? f.classList.contains("note-figure--wrap-" + w[0]) : !/wrap-/.test(f.className)) : false,
          run: function () { figEdit(function (f) { clearFigClasses(f); if (w[0]) { f.classList.add("note-figure--wrap-" + w[0]); if (!f.style.width) f.style.width = "40%"; } }); }
        };
      });
    }
  });
  ui.tool("picture", "edit", { id: "picAlt", label: "Alt text and caption", icon: "alt", prio: 2, run: function () { var f = figSelected(); if (f) NB.editImage(f); } });
  ui.tool("picture", "edit", { id: "picAnnotate", label: "Draw on this picture", icon: "pen", prio: 2, run: function () { if (NB.ink) NB.ink.use("pen0"); } });
  function removeFig(f) {
    NB.checkpoint();
    var next = f.nextSibling;
    f.remove();
    if (next && next.nodeType === 1) NB.caretAt(next, 0);
    NB.afterEdit();
  }
  ui.tool("picture", "edit", { id: "picRemove", label: "Remove picture", icon: "trash", prio: 2, run: function () { var f = figSelected(); if (f) removeFig(f); } });

  // four corner handles and a size badge on the selected picture (on screen only, never saved)
  var CORNERS = ["nw", "ne", "sw", "se"];
  var handles = CORNERS.map(function (c) {
    return el("span", { class: "note-handle note-handle--" + c, "data-live": "", "data-corner": c, contenteditable: "false", "aria-hidden": "true", title: "Drag to resize" });
  });
  var badge = el("span", { class: "note-size", "data-live": "", contenteditable: "false", "aria-hidden": "true" });
  function placeHandle() {
    var f = figSelected();
    if (f && f.querySelector("img")) {
      handles.forEach(function (h) { if (h.parentNode !== f) f.appendChild(h); });
      fitHandles(f);
    } else {
      handles.forEach(function (h) { if (h.parentNode) h.remove(); });
      if (badge.parentNode) badge.remove();
    }
  }
  NB.on("selection", placeHandle);
  NB.on("load", placeHandle);
  doc.addEventListener("click", function () { setTimeout(function () { placeHandle(); ui.refresh(); }, 0); });
  // the handles sit on the picture's corners, above any caption
  function fitHandles(f) {
    var img = f.querySelector("img");
    if (!img) return;
    var top = img.offsetTop, left = img.offsetLeft, w = img.offsetWidth, h = img.offsetHeight;
    handles.forEach(function (hd) {
      var c = hd.getAttribute("data-corner");
      hd.style.top = (c[0] === "n" ? top : top + h) - 6 + "px";
      hd.style.left = (c[1] === "w" ? left : left + w) - 6 + "px";
    });
  }
  window.addEventListener("resize", function () { var f = figSelected(); if (f) fitHandles(f); fitCrop(); });
  function widthPct(f) {
    var w = f.style.width;
    if (/%$/.test(w)) return Math.round(parseFloat(w));
    return Math.round(f.getBoundingClientRect().width / doc.getBoundingClientRect().width * 100);
  }
  handles.forEach(function (handle) {
    handle.addEventListener("pointerdown", function (e) {
      var f = handle.parentNode;
      if (!f || e.button > 0) return;
      e.preventDefault();
      e.stopPropagation();
      try { handle.setPointerCapture(e.pointerId); } catch (err) { /* a pointer the browser no longer tracks */ }
      NB.checkpoint();
      var startX = e.clientX, startW = f.getBoundingClientRect().width, full = doc.getBoundingClientRect().width;
      // a left-hand corner grows the picture as it moves left; a centred picture grows on both sides
      var dir = /w$/.test(handle.getAttribute("data-corner")) ? -1 : 1, k = f.classList.contains("note-figure--center") ? 2 : 1;
      f.classList.add("is-resizing");
      f.appendChild(badge);
      function move(ev) {
        var w = startW + (ev.clientX - startX) * dir * k;
        var pct = Math.round(Math.max(8, Math.min(100, w / full * 100)));
        f.style.width = pct + "%";
        badge.textContent = pct + "%";
        fitHandles(f);
      }
      move(e);
      function up() {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        handle.removeEventListener("pointercancel", up);
        f.classList.remove("is-resizing");
        if (badge.parentNode) badge.remove();
        NB.markDirty();
        ui.refresh();
      }
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
      handle.addEventListener("pointercancel", up);
    });
  });
  // an exact width, as a share of the page
  ui.tool("picture", "size", {
    id: "picWidth", label: "Width (% of the page)", type: "custom", prio: 1,
    render: function () {
      var input = el("input", { type: "number", class: "nb-rsize__in nb-rsize__in--pct", min: "8", max: "100", step: "5", "aria-label": "Picture width, percent of the page" });
      var wrap = el("label", { class: "nb-rsize nb-rpct", "data-tip": "Width (% of the page)", "data-hint": "Or drag a corner of the picture" }, [input, el("span", { class: "nb-rpct__unit", text: "%" })]);
      function commit() {
        var v = Math.round(parseFloat(input.value));
        if (!isFinite(v)) return;
        v = Math.max(8, Math.min(100, v));
        figEdit(function (f) { f.style.width = v + "%"; });
      }
      input.addEventListener("change", commit);
      input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); commit(); NB.restore(); } });
      wrap._input = input;
      return wrap;
    },
    update: function (node, off) {
      var f = figSelected();
      node._input.disabled = off || !f;
      if (document.activeElement !== node._input) node._input.value = f ? widthPct(f) : "";
    }
  });
  // Delete or Backspace removes the selected picture
  doc.addEventListener("keydown", function (e) {
    var f = figSelected();
    if (crop || !f || (e.key !== "Delete" && e.key !== "Backspace") || NB.closestIn(NB.selNode(), "figcaption")) return;
    if (window.getSelection().isCollapsed) { e.preventDefault(); removeFig(f); }
  });

  /* ---------- moving a picture: drag it to another place in the note ----------
     With a mouse, drag the picture itself; on a touch screen, tap it first and
     then drag. A line shows where it will land: between the note's blocks. */
  var dropLine = el("div", { class: "nb-drop-line", "aria-hidden": "true" });
  function dropSpot(y, f) {
    var blocks = Array.prototype.filter.call(doc.children, function (n) { return n !== f && !n.hasAttribute("data-live"); });
    var spot = null;
    for (var i = 0; i < blocks.length; i++) {
      var r = blocks[i].getBoundingClientRect();
      if (!r.height && !r.width) continue;
      if (y < r.top + r.height / 2) return { ref: blocks[i], before: true, y: r.top };
      spot = { ref: blocks[i], before: false, y: r.bottom };
    }
    return spot;
  }
  function unchanged(f, spot) {
    if (f.parentNode !== doc) return false;
    return spot.before ? spot.ref.previousElementSibling === f : spot.ref.nextElementSibling === f;
  }
  doc.addEventListener("pointerdown", function (e) {
    if (e.button > 0 || crop || e.target.tagName !== "IMG") return;
    var f = e.target.closest("figure.note-figure");
    if (!f || !NB.inDoc(f) || f.closest(".note-drawing")) return;
    if (e.pointerType !== "mouse" && !f.classList.contains("is-selected")) return;
    e.preventDefault();   // no browser image drag, no text selection
    var sx = e.clientX, sy = e.clientY, moving = false, spot = null, scroller = NB.scrollEl;
    function move(ev) {
      if (!moving) {
        if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 6) return;
        moving = true;
        f.classList.add("is-moving");
        document.body.classList.add("nb-moving-pic");
        document.body.appendChild(dropLine);
      }
      // near the top or bottom edge, the note scrolls
      var sr = scroller.getBoundingClientRect();
      if (ev.clientY < sr.top + 40) scroller.scrollTop -= 14;
      else if (ev.clientY > sr.bottom - 40) scroller.scrollTop += 14;
      spot = dropSpot(ev.clientY, f);
      dropLine.hidden = !spot || unchanged(f, spot);
      if (spot) {
        var dr = doc.getBoundingClientRect();
        dropLine.style.top = Math.round(spot.y - 2) + "px";
        dropLine.style.left = Math.round(dr.left) + "px";
        dropLine.style.width = Math.round(dr.width) + "px";
      }
    }
    function done(drop) {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      dropLine.remove();
      f.classList.remove("is-moving");
      document.body.classList.remove("nb-moving-pic");
      if (!drop || !moving || !spot || unchanged(f, spot)) return;
      NB.checkpoint();
      if (spot.before) doc.insertBefore(f, spot.ref); else spot.ref.after(f);
      f.classList.add("is-selected");
      NB.markDirty();
      placeHandle();
      ui.refresh();
    }
    function up() { done(true); }
    function cancel() { done(false); }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  });
  // the same, a block at a time, from the Picture tab
  function nudgeFig(dir) {
    figEdit(function (f) {
      var top = f;
      while (top.parentNode && top.parentNode !== doc) top = top.parentNode;
      if (top !== f) { if (dir < 0) doc.insertBefore(f, top); else top.after(f); }
      else {
        var s = dir < 0 ? f.previousElementSibling : f.nextElementSibling;
        if (!s) return;
        if (dir < 0) s.before(f); else s.after(f);
      }
      f.scrollIntoView({ block: "nearest" });
    });
  }
  ui.tool("picture", "arrange", { id: "picUp", label: "Move picture up", icon: "moveUp", prio: 2, hint: "Or drag the picture", run: function () { nudgeFig(-1); } });
  ui.tool("picture", "arrange", { id: "picDown", label: "Move picture down", icon: "moveDown", prio: 2, hint: "Or drag the picture", run: function () { nudgeFig(1); } });

  /* ---------- cropping ----------
     Crop puts a frame on the picture: drag its edges and corners, or drag it
     to move it. Crop (or Enter) keeps what is inside the frame as a new
     picture; Cancel (or Esc) leaves it. Undo brings the whole picture back. */
  var crop = null;
  var CROP_HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function fitCrop() {
    if (!crop) return;
    var img = crop.img;
    crop.ui.style.top = img.offsetTop + "px";
    crop.ui.style.left = img.offsetLeft + "px";
    crop.ui.style.width = img.offsetWidth + "px";
    crop.ui.style.height = img.offsetHeight + "px";
    crop.bar.style.top = img.offsetTop + img.offsetHeight + 8 + "px";
    crop.bar.style.left = img.offsetLeft + "px";
    crop.bar.style.width = img.offsetWidth + "px";
  }
  function paintCrop() {
    var r = crop.r, b = crop.box.style;
    b.left = r.l * 100 + "%";
    b.top = r.t * 100 + "%";
    b.width = (r.r - r.l) * 100 + "%";
    b.height = (r.b - r.t) * 100 + "%";
    var img = crop.img;
    crop.size.textContent = Math.round((r.r - r.l) * img.naturalWidth) + " × " + Math.round((r.b - r.t) * img.naturalHeight);
  }
  function startCrop() {
    var f = figSelected(), img = f && f.querySelector("img");
    if (!img || crop) return;
    if (!img.naturalWidth || img.classList.contains("is-missing")) { NB.toast("This picture can't be cropped."); return; }
    var box = el("div", { class: "note-crop__box" }, CROP_HANDLES.map(function (h) {
      return el("span", { class: "note-crop__h note-crop__h--" + h, "data-h": h });
    }));
    var ui2 = el("div", { class: "note-crop", "data-live": "", contenteditable: "false" }, [box]);
    var size = el("span", { class: "note-crop__size" });
    var bar = el("div", { class: "note-crop__bar", "data-live": "", contenteditable: "false" }, [
      size,
      el("button", { type: "button", class: "note-crop__btn", "data-crop": "reset", text: "Reset" }),
      el("button", { type: "button", class: "note-crop__btn", "data-crop": "cancel", text: "Cancel" }),
      el("button", { type: "button", class: "note-crop__btn note-crop__btn--ok", "data-crop": "apply", text: "Crop" })
    ]);
    f.appendChild(ui2);
    f.appendChild(bar);
    f.classList.add("is-cropping");
    crop = { f: f, img: img, ui: ui2, box: box, bar: bar, size: size, r: { l: 0, t: 0, r: 1, b: 1 } };
    ui2.addEventListener("pointerdown", dragCrop);
    bar.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("[data-crop]");
      if (!b) return;
      e.stopPropagation();
      var act = b.getAttribute("data-crop");
      if (act === "apply") applyCrop();
      else if (act === "cancel") endCrop();
      else { crop.r = { l: 0, t: 0, r: 1, b: 1 }; paintCrop(); }
    });
    fitCrop();
    paintCrop();
    placeHandle();
    ui.refresh();
  }
  function endCrop() {
    if (!crop) return;
    var c = crop;
    crop = null;
    c.ui.remove();
    c.bar.remove();
    c.f.classList.remove("is-cropping");
    placeHandle();
    ui.refresh();
  }
  function dragCrop(e) {
    if (!crop || e.button > 0) return;
    var h = e.target.getAttribute && e.target.getAttribute("data-h");
    if (!h && e.target !== crop.box) return;
    e.preventDefault();
    e.stopPropagation();
    try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* a pointer the browser no longer tracks */ }
    var rect = crop.img.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, s = crop.r, MIN = 0.04;
    var t = e.target;
    function move(ev) {
      var dx = (ev.clientX - sx) / rect.width, dy = (ev.clientY - sy) / rect.height;
      var r = { l: s.l, t: s.t, r: s.r, b: s.b };
      if (!h) {
        var w = s.r - s.l, hh = s.b - s.t;
        r.l = clamp(s.l + dx, 0, 1 - w); r.r = r.l + w;
        r.t = clamp(s.t + dy, 0, 1 - hh); r.b = r.t + hh;
      } else {
        if (/w/.test(h)) r.l = clamp(s.l + dx, 0, s.r - MIN);
        if (/e/.test(h)) r.r = clamp(s.r + dx, s.l + MIN, 1);
        if (/n/.test(h)) r.t = clamp(s.t + dy, 0, s.b - MIN);
        if (/s/.test(h)) r.b = clamp(s.b + dy, s.t + MIN, 1);
      }
      crop.r = r;
      paintCrop();
    }
    function up() {
      t.removeEventListener("pointermove", move);
      t.removeEventListener("pointerup", up);
      t.removeEventListener("pointercancel", up);
    }
    t.addEventListener("pointermove", move);
    t.addEventListener("pointerup", up);
    t.addEventListener("pointercancel", up);
  }
  function applyCrop() {
    if (!crop) return;
    var c = crop, r = c.r, img = c.img, f = c.f, page = NB.cur.page;
    var fw = r.r - r.l, fh = r.b - r.t;
    endCrop();
    if (fw > 0.995 && fh > 0.995) return;   // nothing trimmed
    var nw = img.naturalWidth, nh = img.naturalHeight;
    var sw = Math.max(1, Math.round(fw * nw)), sh = Math.max(1, Math.round(fh * nh));
    var cv = document.createElement("canvas");
    cv.width = sw;
    cv.height = sh;
    cv.getContext("2d").drawImage(img, Math.round(r.l * nw), Math.round(r.t * nh), sw, sh, 0, 0, sw, sh);
    fetch(img.currentSrc || img.src).then(function (res) { return res.blob(); }).catch(function () { return null; }).then(function (orig) {
      var type = orig && /^image\/(jpeg|webp)$/.test(orig.type) ? orig.type : "image/png";
      return new Promise(function (resolve, reject) {
        cv.toBlob(function (b) { if (b) resolve(b); else reject(new Error("the picture couldn't be redrawn")); }, type, 0.92);
      });
    }).then(function (blob) {
      var ext = blob.type === "image/jpeg" ? "jpg" : blob.type.split("/")[1];
      return NB.storeFile(new File([blob], "Cropped picture." + ext, { type: blob.type }));
    }).then(function (rec) {
      if (NB.cur.page !== page || !NB.inDoc(f)) return;
      NB.checkpoint();
      return NB.fileURL(rec.id).then(function (url) {
        var w = parseFloat(img.getAttribute("width")), h = parseFloat(img.getAttribute("height"));
        img.setAttribute("data-file", rec.id);
        img.src = url;
        if (w && h) { img.setAttribute("width", String(Math.max(1, Math.round(w * fw)))); img.setAttribute("height", String(Math.max(1, Math.round(h * fh)))); }
        else { img.removeAttribute("width"); img.removeAttribute("height"); }
        // a picture with a set width keeps its scale: it loses the part that was cut
        if (/%$/.test(f.style.width)) f.style.width = Math.max(8, Math.round(parseFloat(f.style.width) * fw)) + "%";
        f.classList.add("is-selected");
        NB.markDirty();
        img.addEventListener("load", function () { placeHandle(); }, { once: true });
        ui.refresh();
      });
    }).catch(function (err) {
      NB.toast("Couldn't crop the picture: " + NB.errText(err));
    });
  }
  ui.tool("picture", "edit", {
    id: "picCrop", label: "Crop", icon: "crop", type: "toggle", prio: 1, hint: "Drag the frame's edges, then Crop or Enter",
    run: function () { if (crop) applyCrop(); else startCrop(); },
    pressed: function () { return !!crop; }
  });
  document.addEventListener("keydown", function (e) {
    if (!crop) return;
    if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); applyCrop(); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); endCrop(); }
  }, true);
  window.addEventListener("resize", fitCrop);
  // choosing something else, or another page, ends the crop without changing anything
  NB.on("selection", function () { if (crop && (!NB.inDoc(crop.f) || figSelected() !== crop.f)) endCrop(); });
  NB.on("load", function () { if (crop) endCrop(); });

  /* =====================================================================
     PDF previews, audio and video
     ===================================================================== */
  function storeAnd(file, max, kind, make) {
    if (!NB.loaded) return;
    if (!file.size) { NB.toast("“" + file.name + "” is empty, so it wasn't added."); return; }
    if (file.size > max) { NB.toast("“" + file.name + "” is " + NB.fmtSize(file.size) + ". " + kind + " can be up to " + NB.fmtSize(max) + "."); return; }
    NB.restore();
    var pageAtStart = NB.cur.page;
    NB.storeFile(file).then(function (rec) {
      if (NB.cur.page !== pageAtStart || !NB.loaded) { NB.toast("The file was saved, but the page changed before it could be placed."); return; }
      var node = make(rec);
      NB.insertBlock(node);
      NB.hydrate(node);
    }, function (err) { NB.toast("Couldn't save “" + file.name + "”: " + NB.errText(err)); });
  }
  function insertPdf(file) {
    storeAnd(file, NB.MAX_FILE, "PDFs", function (rec) {
      var chip = el("a", { class: "note-file", contenteditable: "false", "data-file": rec.id, "data-name": rec.name, "data-type": rec.type || "application/pdf", "data-size": String(rec.size) },
        [rec.name, " ", el("span", { class: "note-file__size", text: NB.fmtSize(rec.size) })]);
      return el("figure", { class: "note-pdf", contenteditable: "false", "data-file": rec.id, "data-name": rec.name }, [chip]);
    });
  }
  function insertMedia(file) {
    var video = /^video\//.test(file.type);
    storeAnd(file, NB.MAX_MEDIA, "Audio and video files", function (rec) {
      var m = el(video ? "video" : "audio", { controls: "", "data-file": rec.id, "data-name": rec.name, "data-type": rec.type, "data-size": String(rec.size) });
      return el("figure", { class: "note-media", contenteditable: "false" }, [m, el("figcaption", { contenteditable: "true", text: rec.name.replace(/\.[^.]+$/, "") })]);
    });
  }
  NB.hooks.file.push(function (f) {
    if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) { insertPdf(f); return true; }
    if (/^(audio|video)\//.test(f.type)) { insertMedia(f); return true; }
    return false;
  });
  // the preview frame is made when the page opens and never saved
  NB.hooks.hydrate.push(function (root) {
    var figs = root.matches && root.matches("figure.note-pdf") ? [root] : $$("figure.note-pdf[data-file]", root);
    figs.forEach(function (fig) {
      if (fig.querySelector("iframe")) return;
      NB.fileURL(fig.getAttribute("data-file")).catch(function () { return null; }).then(function (u) {
        if (!u || fig.querySelector("iframe")) return;
        fig.appendChild(el("iframe", { "data-live": "", src: u + "#view=FitH", title: "Preview of " + (fig.getAttribute("data-name") || "PDF"), loading: "lazy" }));
      });
    });
  });
  $("#nb-pdf-file").addEventListener("change", function () { var f = this.files && this.files[0]; this.value = ""; if (f) insertPdf(f); });
  $("#nb-media-file").addEventListener("change", function () { var f = this.files && this.files[0]; this.value = ""; if (f) insertMedia(f); });
  ui.tool("insert", "media", { id: "pdf", label: "PDF with preview", icon: "pdf", prio: 2, run: function () { NB.restore(); $("#nb-pdf-file").click(); } });

  // recording from the microphone
  function recorder(close) {
    var wrap = el("div", { class: "nb-rec" });
    var timeEl = el("span", { class: "nb-rec__time", text: "0:00" });
    var btn = ui.button("Start recording", function () {}, "btn--primary");
    var rec = null, chunks = [], timer = 0, started = 0, stream = null;
    function tick() { var s = Math.floor((Date.now() - started) / 1000); timeEl.textContent = Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
    function stopAll() { clearInterval(timer); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    btn.addEventListener("click", function () {
      if (rec && rec.state === "recording") { rec.stop(); return; }
      if (!navigator.mediaDevices || !window.MediaRecorder) { NB.toast("This browser can't record audio."); return; }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
        stream = s;
        rec = new MediaRecorder(s);
        chunks = [];
        rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          stopAll();
          var type = (rec.mimeType || "audio/webm").split(";")[0], ext = /ogg/.test(type) ? "ogg" : /mp4/.test(type) ? "m4a" : "webm";
          var when = new Date();
          var name = "Recording " + when.toLocaleDateString(undefined, { day: "numeric", month: "short" }) + " " + when.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }) + "." + ext;
          close();
          insertMedia(new File(chunks, name, { type: type }));
        };
        rec.start();
        started = Date.now();
        timer = setInterval(tick, 500);
        btn.textContent = "Stop and insert";
        wrap.classList.add("is-on");
      }, function () { NB.toast("The microphone wasn't available, so nothing was recorded."); });
    });
    wrap.appendChild(el("div", { class: "nb-rec__row" }, [el("span", { class: "nb-rec__dot" }), timeEl, btn]));
    wrap.appendChild(el("p", { class: "nb-pop__note", text: "Your browser will ask to use the microphone. The recording is kept with this page." }));
    return { node: wrap, stop: function () { if (rec && rec.state === "recording") { rec.onstop = null; rec.stop(); } stopAll(); } };
  }
  function openRecorder() {
    var anchor = $('[data-tool="av"]:not(.is-over)') || $(".nb-rmore") || NB.ribbonEl;
    var r = recorder(function () { ui.closePopover(); });
    ui.popover(anchor, r.node, { label: "Record audio", onclose: r.stop });
  }
  ui.tool("insert", "media", {
    id: "av", label: "Audio and video", icon: "media", type: "menu", prio: 3,
    menu: function () {
      return [
        { label: "Audio or video file…", icon: "media", run: function () { NB.restore(); $("#nb-media-file").click(); } },
        { label: "Record audio…", icon: "mic", run: function () { setTimeout(openRecorder, 0); } }
      ];
    }
  });

  /* =====================================================================
     Links
     ===================================================================== */
  ui.tool("insert", "links", {
    id: "link", label: "Link", icon: "link", type: "split", keys: "Mod+K", prio: 1, menuLabel: "Link options",
    run: function () { NB.openLinkDialog("web"); },
    menu: function () {
      return [
        { label: "Web link…", icon: "link", keys: "Mod+K", run: function () { NB.openLinkDialog("web"); } },
        { label: "Link to a page in your notes…", icon: "revision", run: function () { NB.openLinkDialog("note"); } },
        { note: ui.keyText("Mod") + "-click a link to open it." }
      ];
    }
  });

  /* =====================================================================
     Equations (LaTeX)
     ===================================================================== */
  function katex() {
    return Promise.all([ui.loadAsset(KATEX + "katex.min.css"), ui.loadAsset(KATEX + "katex.min.js")]).then(function () { return window.katex; });
  }
  function renderEq(node) {
    var tex = node.getAttribute("data-tex") || "", display = node.getAttribute("data-display") === "true";
    node.textContent = tex;
    node.classList.add("is-raw");
    return katex().then(function (K) {
      if (!K || node.getAttribute("data-tex") !== tex) return;
      var holder = el("span", { "data-live": "" });
      holder.innerHTML = K.renderToString(tex, { displayMode: display, throwOnError: false });
      node.textContent = "";
      node.appendChild(holder);
      node.classList.remove("is-raw");
    }, function () { /* the LaTeX stays visible */ });
  }
  NB.hooks.hydrate.push(function (root) { (root.matches && root.matches(".note-eq") ? [root] : $$(".note-eq[data-tex]", root)).forEach(renderEq); });
  NB.hooks.capture.push(function (clone) { $$(".note-eq", clone).forEach(function (n) { n.textContent = n.getAttribute("data-tex") || ""; n.classList.remove("is-raw"); }); });
  var EXAMPLES = [["Fraction", "\\frac{a}{b}"], ["Power", "x^{2}"], ["Root", "\\sqrt{x}"], ["Sum", "\\sum_{i=1}^{n} i"], ["Integral", "\\int_{a}^{b} f(x)\\,dx"],
    ["Limit", "\\lim_{x \\to \\infty}"], ["Matrix", "\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}"], ["Vector", "\\vec{v}"], ["≤", "\\le"], ["≠", "\\neq"], ["∞", "\\infty"], ["θ", "\\theta"]];
  function equationEditor(existing, close) {
    var wrap = el("div", { class: "nb-eq" });
    var area = el("textarea", { class: "nb-eq__tex", rows: "3", spellcheck: "false", placeholder: "e.g. x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}", "aria-label": "LaTeX" });
    area.value = existing ? existing.getAttribute("data-tex") || "" : "";
    var preview = el("div", { class: "nb-eq__preview", "aria-live": "polite" });
    var display = el("input", { type: "checkbox" });
    display.checked = existing ? existing.getAttribute("data-display") === "true" : false;
    var chips = el("div", { class: "nb-eq__chips" });
    EXAMPLES.forEach(function (x) {
      var b = el("button", { type: "button", class: "nb-chip", text: x[0], title: x[1] });
      b.addEventListener("click", function () {
        var s = area.selectionStart, e = area.selectionEnd;
        area.value = area.value.slice(0, s) + x[1] + area.value.slice(e);
        area.focus();
        area.selectionStart = area.selectionEnd = s + x[1].length;
        draw();
      });
      chips.appendChild(b);
    });
    function draw() {
      var tex = area.value.trim();
      if (!tex) { preview.textContent = "The preview appears here."; preview.classList.add("is-empty"); return; }
      preview.classList.remove("is-empty");
      katex().then(function (K) {
        preview.innerHTML = K.renderToString(tex, { displayMode: display.checked, throwOnError: false });
      }, function (err) { preview.textContent = tex + "  (" + err.message + ")"; });
    }
    area.addEventListener("input", draw);
    display.addEventListener("change", draw);
    var ok = ui.button(existing ? "Update" : "Insert", function () {
      var tex = area.value.trim();
      close();
      if (existing) {
        NB.checkpoint();
        if (!tex) { existing.remove(); NB.afterEdit(); return; }
        var want = display.checked;
        if (want !== (existing.tagName === "DIV")) {
          var repl = el(want ? "div" : "span", { class: "note-eq", contenteditable: "false" });
          existing.replaceWith(repl);
          existing = repl;
        }
        existing.setAttribute("data-tex", tex);
        existing.setAttribute("data-display", String(want));
        renderEq(existing);
        NB.markDirty();
        return;
      }
      if (!tex) return;
      var node = el(display.checked ? "div" : "span", { class: "note-eq", contenteditable: "false", "data-tex": tex, "data-display": String(display.checked) });
      if (display.checked) NB.insertBlock(node); else NB.insertInline(node);
      renderEq(node);
    }, "btn--primary");
    area.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); ok.click(); } });
    wrap.appendChild(el("label", { class: "nb-eq__label", text: "LaTeX" }));
    wrap.appendChild(area);
    wrap.appendChild(chips);
    wrap.appendChild(preview);
    wrap.appendChild(el("div", { class: "nb-eq__actions" }, [el("label", { class: "nb-check" }, [display, " On its own line"]), el("span", { class: "nb-dialog__spacer" }), ok]));
    setTimeout(function () { area.focus(); draw(); }, 0);
    return wrap;
  }
  function openEquation() {
    var b = $('[data-tool="equation"]:not(.is-over)') || $(".nb-rmore:not([hidden])") || NB.ribbonEl;
    ui.popover(b, equationEditor(null, function () { ui.closePopover(); }), { wide: true, label: "Equation" });
  }
  ui.tool("insert", "links", { id: "equation", label: "Equation (LaTeX)", icon: "equation", type: "menu", keys: "Alt+=", prio: 2, wide: true, menu: function (close) { return equationEditor(null, close); } });
  ui.shortcut("Alt+=", openEquation);
  doc.addEventListener("dblclick", function (e) {
    var eq = e.target.closest && e.target.closest(".note-eq");
    if (!eq || !NB.inDoc(eq)) return;
    e.preventDefault();
    ui.popover(eq, equationEditor(eq, function () { ui.closePopover(); }), { wide: true, label: "Edit equation" });
  });

  /* =====================================================================
     Symbols
     ===================================================================== */
  var SYMBOLS = [
    ["Greek", "α β γ δ ε ζ η θ λ μ π ρ σ τ φ χ ψ ω Γ Δ Θ Λ Π Σ Φ Ψ Ω"],
    ["Maths", "± × ÷ ≈ ≠ ≤ ≥ ∞ √ ∑ ∏ ∫ ∂ ∇ ∈ ∉ ⊂ ⊆ ∪ ∩ ∅ ∀ ∃ ¬ ∧ ∨ ⇒ ⇔ ∴ ° ′ ″ ‰"],
    ["Arrows", "→ ← ↑ ↓ ↔ ⇐ ⇑ ⇓ ↦ ↗ ↘ ⟶ ⟵"],
    ["Currency", "$ € £ ¥ ¢ ₩ ₹ ₽ ₿"],
    ["Other", "• · … — – § ¶ © ® ™ ✓ ✗ ★ ☆ ♪ ※ 〜 「 」 『 』 。 、"]
  ];
  ui.tool("insert", "links", {
    id: "symbol", label: "Symbol", icon: "symbol", type: "menu", prio: 3,
    menu: function () {
      var wrap = el("div", { class: "nb-symbols" });
      SYMBOLS.forEach(function (row) {
        wrap.appendChild(el("p", { class: "nb-pop__head", text: row[0] }));
        var grid = el("div", { class: "nb-symbols__grid" });
        row[1].split(" ").forEach(function (ch) {
          var b = el("button", { type: "button", text: ch, "aria-label": "Insert " + ch });
          b.addEventListener("click", function () { NB.exec("insertText", ch); });
          grid.appendChild(b);
        });
        wrap.appendChild(grid);
      });
      return wrap;
    }
  });

  /* =====================================================================
     Code blocks with syntax highlighting
     ===================================================================== */
  var LANGS = [["plaintext", "Plain text"], ["javascript", "JavaScript"], ["typescript", "TypeScript"], ["python", "Python"], ["java", "Java"], ["c", "C"], ["cpp", "C++"],
    ["csharp", "C#"], ["go", "Go"], ["rust", "Rust"], ["sql", "SQL"], ["bash", "Shell"], ["xml", "HTML / XML"], ["css", "CSS"], ["json", "JSON"], ["r", "R"], ["markdown", "Markdown"]];
  var prefs = NB.prefs;
  prefs.codeLang = prefs.codeLang || "python";
  function codeText(pre) {
    var c = pre.cloneNode(true);
    $$("br", c).forEach(function (b) { b.replaceWith("\n"); });
    return c.textContent;
  }
  function highlight(pre) {
    var lang = pre.getAttribute("data-lang") || "plaintext";
    pre._dirty = false;
    if (lang === "plaintext") { if (pre.querySelector("span, br")) pre.textContent = codeText(pre); return; }
    ui.loadAsset(HLJS).then(function () {
      if (!window.hljs || !doc.contains(pre) || pre._dirty) return;
      if (pre.contains(window.getSelection().anchorNode)) { pre._dirty = true; return; }   // never under the caret
      try { pre.innerHTML = window.hljs.highlight(codeText(pre), { language: lang, ignoreIllegals: true }).value; } catch (e) { /* unknown language: leave it plain */ }
    }, function () { /* plain code stays */ });
  }
  NB.hooks.hydrate.push(function (root) { (root.matches && root.matches("pre.note-code") ? [root] : $$("pre.note-code", root)).forEach(function (p) { p.spellcheck = false; highlight(p); }); });
  NB.hooks.capture.push(function (clone) { $$("pre.note-code", clone).forEach(function (p) { p.textContent = codeText(p).replace(/\n$/, ""); }); });
  var lastPre = null;
  NB.on("selection", function () {
    var pre = NB.closestIn(NB.selNode(), "pre.note-code");
    if (lastPre && lastPre !== pre && lastPre._dirty && doc.contains(lastPre)) highlight(lastPre);
    lastPre = pre;
  });
  doc.addEventListener("input", function () { var pre = NB.closestIn(NB.selNode(), "pre.note-code"); if (pre) pre._dirty = true; });
  function insertCode(lang) {
    var cur = NB.closestIn(here(), "pre.note-code");
    if (cur) {
      NB.checkpoint();
      cur.setAttribute("data-lang", lang);
      cur._dirty = true;
      NB.markDirty();
      ui.refresh();
      return;
    }
    var r = NB.restore(), text = r.collapsed ? "" : r.toString();
    var pre = el("pre", { class: "note-code", "data-lang": lang, spellcheck: "false" });
    pre.textContent = text + "\n";
    NB.insertBlock(pre);
    NB.caretAt(pre.firstChild, text.length);
  }
  function typeInCode(str) {
    var s = window.getSelection();
    if (!s.rangeCount) return;
    NB.checkpoint();
    var r = s.getRangeAt(0), pre = NB.closestIn(r.startContainer, "pre.note-code");
    r.deleteContents();
    var t = document.createTextNode(str);
    r.insertNode(t);
    // a pre shows a last empty line only if another newline follows it
    var rest = document.createRange();
    rest.setStartAfter(t);
    rest.setEnd(pre, pre.childNodes.length);
    if (!/\n$/.test(codeText(pre)) || (str === "\n" && !rest.toString() && !rest.cloneContents().querySelector("br"))) pre.appendChild(document.createTextNode("\n"));
    var nr = document.createRange();
    nr.setStartAfter(t);
    nr.collapse(true);
    s.removeAllRanges();
    s.addRange(nr);
    pre._dirty = true;
    NB.afterEdit();
  }
  doc.addEventListener("keydown", function (e) {
    var pre = NB.closestIn(NB.selNode(), "pre.note-code");
    if (!pre || e.defaultPrevented) return;
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      var next = pre.nextElementSibling;
      if (!next || next.nodeName !== "P") { next = el("p", null, [el("br")]); pre.after(next); NB.markDirty(); }
      NB.caretAt(next, 0);
    } else if (e.key === "Enter") { e.preventDefault(); typeInCode("\n"); }
    else if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); typeInCode("  "); }
  }, true);
  ui.tool("insert", "blocks", {
    id: "code", label: "Code block", icon: "code", type: "split", prio: 2, menuLabel: "Code language",
    hint: ui.keyText("Mod+Enter") + " leaves the block",
    pressed: function () { return !!NB.closestIn(here(), "pre.note-code"); },
    run: function () { insertCode(prefs.codeLang); },
    menu: function () {
      var cur = NB.closestIn(here(), "pre.note-code"), lang = cur ? cur.getAttribute("data-lang") : prefs.codeLang;
      return [{ header: cur ? "Language of this block" : "New code block in" }].concat(LANGS.map(function (l) {
        return { label: l[1], checked: l[0] === lang, run: function () { prefs.codeLang = l[0]; NB.savePrefs(); insertCode(l[0]); } };
      }));
    }
  });

  /* =====================================================================
     Text boxes, callouts, dividers
     ===================================================================== */
  ui.tool("insert", "blocks", {
    id: "textbox", label: "Text box", icon: "textbox", prio: 3,
    run: function () { blockWithCaret(el("div", { class: "note-textbox" }, [el("p", null, [el("br")])])); }
  });
  var CALLOUTS = [["info", "Note"], ["tip", "Tip"], ["warning", "Warning"], ["important", "Important"]];
  function insertCallout(kind) {
    var r = NB.restore(), b = NB.topBlock(r.startContainer);
    var inBox = NB.closestIn(r.startContainer, ".note-callout");
    if (inBox) { NB.checkpoint(); inBox.className = "note-callout note-callout--" + kind; NB.afterEdit(); return; }
    // the paragraph with the caret becomes the callout's first line
    if (b && b.nodeName === "P" && NB.topBlock(r.endContainer) === b && !NB.isBlank(b)) {
      NB.checkpoint();
      var box = el("div", { class: "note-callout note-callout--" + kind });
      b.replaceWith(box);
      box.appendChild(b);
      if (!box.nextElementSibling) box.after(el("p", null, [el("br")]));
      NB.afterEdit();
      return;
    }
    blockWithCaret(el("div", { class: "note-callout note-callout--" + kind }, [el("p", null, [el("br")])]));
  }
  ui.tool("insert", "blocks", {
    id: "callout", label: "Callout", icon: "callout", type: "split", prio: 2, menuLabel: "Callout types",
    run: function () { insertCallout("info"); },
    menu: function () { return CALLOUTS.map(function (c) { return { label: c[1], icon: "callout", run: function () { insertCallout(c[0]); } }; }); }
  });
  ui.tool("insert", "blocks", { id: "divider", label: "Divider", icon: "divider", prio: 3, run: function () { NB.insertBlock(el("hr")); } });

  /* =====================================================================
     Shapes and diagrams: an SVG drawing block you can draw on (Draw tab)
     ===================================================================== */
  var INK = "#3f3836", FILL = "#f8e2dd", FILL2 = "#e4e9d6", FONT = 'font-family="Lora, Georgia, serif"';
  function shapeSvg(w, h, inner) { return '<svg class="note-ink" xmlns="' + SVG_NS + '" viewBox="0 0 ' + w + " " + h + '">' + inner + "</svg>"; }
  function label(x, y, t, size) { return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-size="' + (size || 22) + '" ' + FONT + ' fill="' + INK + '">' + t + "</text>"; }
  function box(x, y, w, h, t, fill) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="14" fill="' + (fill || FILL) + '" stroke="' + INK + '" stroke-width="2"/>' + (t ? label(x + w / 2, y + h / 2 + 7, t) : "");
  }
  function arrowPath(x1, y1, x2, y2) {
    var a = Math.atan2(y2 - y1, x2 - x1), l = 16;
    var p1 = (x2 - l * Math.cos(a - 0.45)).toFixed(1) + " " + (y2 - l * Math.sin(a - 0.45)).toFixed(1);
    var p2 = (x2 - l * Math.cos(a + 0.45)).toFixed(1) + " " + (y2 - l * Math.sin(a + 0.45)).toFixed(1);
    return '<path d="M' + x1 + " " + y1 + "L" + x2 + " " + y2 + "M" + p1 + "L" + x2 + " " + y2 + "L" + p2 + '" fill="none" stroke="' + INK + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  var SHAPES = {
    rect: ["Rectangle", "rect", function () { return shapeSvg(1000, 300, '<rect x="350" y="60" width="300" height="180" fill="' + FILL + '" stroke="' + INK + '" stroke-width="2.5"/>'); }],
    rounded: ["Rounded box", "rect", function () { return shapeSvg(1000, 300, box(350, 60, 300, 180, "", FILL)); }],
    ellipse: ["Ellipse", "ellipse", function () { return shapeSvg(1000, 300, '<ellipse cx="500" cy="150" rx="170" ry="95" fill="' + FILL2 + '" stroke="' + INK + '" stroke-width="2.5"/>'); }],
    triangle: ["Triangle", "triangle", function () { return shapeSvg(1000, 300, '<polygon points="500,40 640,260 360,260" fill="' + FILL + '" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>'); }],
    diamond: ["Diamond", "shapes", function () { return shapeSvg(1000, 300, '<polygon points="500,30 640,150 500,270 360,150" fill="' + FILL2 + '" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>'); }],
    arrow: ["Arrow", "arrow", function () { return shapeSvg(1000, 200, arrowPath(300, 100, 700, 100)); }],
    flow: ["Flowchart: three steps", "shapes", function () {
      return shapeSvg(1000, 260, box(40, 80, 230, 100, "Step 1") + arrowPath(280, 130, 375, 130) + box(385, 80, 230, 100, "Step 2", FILL2) + arrowPath(625, 130, 720, 130) + box(730, 80, 230, 100, "Step 3"));
    }],
    decision: ["Flowchart: decision", "shapes", function () {
      return shapeSvg(1000, 380, box(60, 140, 220, 100, "Start") + arrowPath(290, 190, 380, 190) +
        '<polygon points="510,80 640,190 510,300 380,190" fill="' + FILL2 + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' + label(510, 197, "Question?") +
        arrowPath(640, 190, 730, 100) + arrowPath(640, 190, 730, 280) + box(740, 50, 200, 90, "Yes") + box(740, 240, 200, 90, "No", FILL2));
    }],
    cycle: ["Cycle", "history", function () {
      return shapeSvg(1000, 420, box(400, 20, 200, 80, "Plan") + box(720, 170, 200, 80, "Do", FILL2) + box(400, 320, 200, 80, "Check") + box(80, 170, 200, 80, "Act", FILL2) +
        arrowPath(610, 70, 770, 160) + arrowPath(800, 260, 610, 350) + arrowPath(390, 360, 200, 260) + arrowPath(220, 160, 390, 70));
    }],
    venn: ["Venn diagram", "mindmap", function () {
      return shapeSvg(1000, 360, '<circle cx="410" cy="180" r="150" fill="' + FILL + '" fill-opacity=".7" stroke="' + INK + '" stroke-width="2"/><circle cx="590" cy="180" r="150" fill="' + FILL2 + '" fill-opacity=".7" stroke="' + INK + '" stroke-width="2"/>' +
        label(330, 187, "A") + label(670, 187, "B") + label(500, 187, "Both", 20));
    }],
    timeline: ["Timeline", "divider", function () {
      var inner = '<path d="M60 150H940" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>';
      [150, 383, 616, 850].forEach(function (x, i) {
        inner += '<circle cx="' + x + '" cy="150" r="11" fill="' + (i % 2 ? FILL2 : FILL) + '" stroke="' + INK + '" stroke-width="2"/>' + label(x, i % 2 ? 210 : 110, "Event " + (i + 1));
      });
      return shapeSvg(1000, 280, inner);
    }]
  };
  function insertDrawing(svgMarkup) {
    var fig = el("figure", { class: "note-drawing", contenteditable: "false" });
    fig.innerHTML = NB.sanitize(svgMarkup, true);
    NB.insertBlock(fig);
    return fig;
  }
  ui.tool("insert", "draw", {
    id: "shapes", label: "Shapes and diagrams", icon: "shapes", type: "menu", prio: 2,
    menu: function () {
      var items = [{ header: "Shapes" }];
      ["rect", "rounded", "ellipse", "triangle", "diamond", "arrow"].forEach(function (k) { items.push({ label: SHAPES[k][0], icon: SHAPES[k][1], run: function () { insertDrawing(SHAPES[k][2]()); } }); });
      items.push({ header: "Diagrams" });
      ["flow", "decision", "cycle", "venn", "timeline"].forEach(function (k) { items.push({ label: SHAPES[k][0], icon: SHAPES[k][1], run: function () { insertDrawing(SHAPES[k][2]()); } }); });
      items.push({ note: "To change a label, choose Select on the Draw tab and double-click it." });
      return items;
    }
  });
  ui.tool("insert", "draw", {
    id: "canvas", label: "Drawing space", icon: "canvas", prio: 3,
    run: function () { insertDrawing(shapeSvg(1000, 400, "")); if (NB.ink) NB.ink.use("pen0"); }
  });

  /* =====================================================================
     Date and time
     ===================================================================== */
  function dateText(kind) {
    var d = new Date();
    var date = d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    var time = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    if (kind === "date") return date;
    if (kind === "time") return time;
    if (kind === "short") return d.toLocaleDateString();
    if (kind === "iso") return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    return date + ", " + time;
  }
  function insertDate(kind) { NB.exec("insertText", dateText(kind)); }
  ui.tool("insert", "time", {
    id: "datetime", label: "Date and time", icon: "calendar", type: "menu", prio: 3,
    menu: function () {
      return [
        { label: dateText("date"), keys: "Alt+Shift+D", run: function () { insertDate("date"); } },
        { label: dateText("time"), keys: "Alt+Shift+T", run: function () { insertDate("time"); } },
        { label: dateText("both"), keys: "Alt+Shift+F", run: function () { insertDate("both"); } },
        { label: dateText("short"), run: function () { insertDate("short"); } },
        { label: dateText("iso"), run: function () { insertDate("iso"); } }
      ];
    }
  });
  ui.shortcut("Alt+Shift+D", function () { insertDate("date"); });
  ui.shortcut("Alt+Shift+T", function () { insertDate("time"); });
  ui.shortcut("Alt+Shift+F", function () { insertDate("both"); });

  NB.insert = { insertDrawing: insertDrawing, makeTable: makeTable, shapeSvg: shapeSvg, renderEq: renderEq, katex: katex };
})();
