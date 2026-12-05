/*
 * Komorebi Wordsearch — the page
 * ------------------------------------------------------------------
 * Draws the puzzle from js/wordsearch/generator.js and handles selection:
 *
 *   drag      press on one end of a word and release on the other
 *   tap       tap one end, then the other (tap the first letter again,
 *             press Escape or use "Cancel selection" to start over)
 *   keyboard  arrows move, Enter or Space marks the first and last letter
 *
 * Progress is kept in localStorage under WORDSEARCH_CONFIG.storageKey,
 * apart from Sudoku and the Daily Case:
 *
 *   { version: 1, puzzle: { …the puzzle data… }, found: ["CORAL", …], updated: ISO time }
 *
 * The highlights are rebuilt from the puzzle's saved paths on every load.
 */
(function () {
  "use strict";
  var W = window.KomorebiWordsearch, CFG = window.WORDSEARCH_CONFIG, FALLBACKS = window.WORDSEARCH_FALLBACKS || {};
  var STORE_VERSION = 1, SVGNS = "http://www.w3.org/2000/svg";
  // watercolour washes for found words, in the order they are found
  var WASHES = ["#f4b7ae", "#c9b6e8", "#b9d4a6", "#f5cf9d", "#b4d2e8", "#efb3c8", "#f1dc94", "#b2dccb"];

  function $(id) { return document.getElementById(id); }
  var boardEl = $("board"), marksEl = $("marks"), wordsEl = $("words"), statusEl = $("status");

  /* ---------- Saved state ---------- */
  function readStore() {
    try {
      var s = JSON.parse(localStorage.getItem(CFG.storageKey));
      if (s && s.version === STORE_VERSION && s.puzzle) return s;
    } catch (e) { /* unreadable: start again */ }
    return null;
  }
  function save() {
    try {
      localStorage.setItem(CFG.storageKey, JSON.stringify({ version: STORE_VERSION, puzzle: puzzle, found: found, updated: new Date().toISOString() }));
    } catch (e) { /* private mode or full: play on unsaved */ }
  }

  /* ---------- Choosing a board ---------- */
  function freshPuzzle(avoidSeed) {
    var p = null;
    for (var i = 0; i < 4 && !p; i++) {
      var seed = W.newSeed();
      if (seed !== avoidSeed) p = W.generate(CFG.theme, seed);
    }
    if (p) return p;
    var fb = FALLBACKS[CFG.theme];
    return fb && W.validatePuzzle(fb).ok ? JSON.parse(JSON.stringify(fb)) : null;
  }

  var puzzle, found, byWord, size;
  (function load() {
    var s = readStore();
    if (s && s.puzzle.theme === CFG.theme && W.validatePuzzle(s.puzzle).ok) {
      puzzle = s.puzzle;
      found = (Array.isArray(s.found) ? s.found : []).filter(function (w, i, a) {
        return a.indexOf(w) === i && puzzle.words.some(function (e) { return e.word === w; });
      });
    } else {
      puzzle = freshPuzzle(); found = [];
    }
  })();

  if (!puzzle) {                                   // nothing valid at all: say so plainly
    statusEl.textContent = "The puzzle couldn't be built. Please reload the page.";
    return;
  }

  /* ---------- Drawing ---------- */
  var cells = [];                                  // cells[r][c] = element
  var focus = { r: 0, c: 0 };

  function setup() {
    size = puzzle.size;
    byWord = {};
    puzzle.words.forEach(function (e) { byWord[e.word] = e; });
    boardEl.style.setProperty("--n", size);
    boardEl.setAttribute("aria-label", "Letter grid, " + size + " by " + size);
    boardEl.innerHTML = ""; cells = [];
    for (var r = 0; r < size; r++) {
      var row = document.createElement("div");
      row.className = "w-row"; row.setAttribute("role", "row");
      cells.push([]);
      for (var c = 0; c < size; c++) {
        var cell = document.createElement("div");
        cell.className = "w-cell"; cell.setAttribute("role", "gridcell");
        cell.textContent = puzzle.grid[r][c];
        cell.dataset.r = r; cell.dataset.c = c;
        cell.tabIndex = -1;
        row.appendChild(cell); cells[r].push(cell);
      }
      boardEl.appendChild(row);
    }
    marksEl.setAttribute("viewBox", "0 0 " + size + " " + size);
    marksEl.setAttribute("preserveAspectRatio", "none");
    $("theme-title").textContent = puzzle.title;

    // the bank: alphabetical, filled column by column (two columns of ten for twenty words)
    wordsEl.innerHTML = "";
    wordsEl.style.setProperty("--rows", Math.ceil(puzzle.words.length / 2));
    puzzle.words.slice().sort(function (a, b) { return a.word < b.word ? -1 : 1; }).forEach(function (e) {
      var li = document.createElement("li");
      li.dataset.word = e.word;
      li.innerHTML = '<span class="w-word"></span><span class="visually-hidden w-word__state"></span>';
      li.firstChild.textContent = e.word;
      wordsEl.appendChild(li);
    });
    focus = { r: 0, c: 0 };
    anchor = null; preview = null;
    renderFound();
    renderSelection();
    setFocus(0, 0, false);
  }

  function isDone() { return found.length === puzzle.words.length; }

  function line(path, cls, color, width) {
    var l = document.createElementNS(SVGNS, "line");
    l.setAttribute("x1", path[1] + 0.5); l.setAttribute("y1", path[0] + 0.5);
    l.setAttribute("x2", path[3] + 0.5); l.setAttribute("y2", path[2] + 0.5);
    l.setAttribute("class", cls);
    if (color) l.setAttribute("stroke", color);
    if (width) l.setAttribute("stroke-width", width);
    return l;
  }

  var foundLayer, selLayer;
  function ensureLayers() {
    if (foundLayer) return;
    marksEl.innerHTML =
      // the filter region is in board units: a straight line's own box has no height, which would hide it
      '<defs><filter id="w-wash" filterUnits="userSpaceOnUse" x="-2" y="-2" width="40" height="40" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="2" seed="7" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="0.09" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
      '<feGaussianBlur in="d" stdDeviation="0.025"/></filter></defs>';
    foundLayer = document.createElementNS(SVGNS, "g"); foundLayer.setAttribute("class", "w-found");
    selLayer = document.createElementNS(SVGNS, "g"); selLayer.setAttribute("class", "w-sel");
    marksEl.appendChild(foundLayer); marksEl.appendChild(selLayer);
  }

  function renderFound() {
    ensureLayers();
    foundLayer.innerHTML = "";
    var inWords = {};
    found.forEach(function (w, i) {
      var e = byWord[w];
      foundLayer.appendChild(line(e.path, "w-mark", WASHES[i % WASHES.length]));
      W.pathCells(e.path).forEach(function (rc) { (inWords[rc[0] + "," + rc[1]] = inWords[rc[0] + "," + rc[1]] || []).push(w); });
    });
    for (var r = 0; r < size; r++) for (var c = 0; c < size; c++) {
      var ws = inWords[r + "," + c];
      cells[r][c].classList.toggle("is-found", !!ws);
      cells[r][c].setAttribute("aria-label", puzzle.grid[r][c] + ", row " + (r + 1) + ", column " + (c + 1) + (ws ? ", in " + ws.join(" and ") : ""));
    }
    Array.prototype.forEach.call(wordsEl.children, function (li) {
      var f = found.indexOf(li.dataset.word) !== -1;
      li.classList.toggle("is-found", f);
      li.lastChild.textContent = f ? " (found)" : "";
    });
    $("count").textContent = found.length + " / " + puzzle.words.length + " found";
    var done = isDone();
    $("done").hidden = !done;
    $("done").textContent = "All " + puzzle.words.length + " found · the sea is clear!";
    $("count").hidden = done;                       // the finished message takes the counter's place
    boardEl.classList.toggle("is-done", done);
    $("count").classList.toggle("is-done", done);
  }

  /* ---------- Selection ---------- */
  var anchor = null;     // first end chosen by a tap or Enter: {r, c}
  var preview = null;    // path being shown: [r0, c0, r1, c1]
  var drag = null;       // {id, start, end, moved}

  function renderSelection() {
    ensureLayers();
    selLayer.innerHTML = "";
    var p = preview || (anchor && [anchor.r, anchor.c, anchor.r, anchor.c]);
    if (p) {
      if (p[0] === p[2] && p[1] === p[3]) {
        var ring = document.createElementNS(SVGNS, "circle");
        ring.setAttribute("cx", p[1] + 0.5); ring.setAttribute("cy", p[0] + 0.5); ring.setAttribute("r", 0.39);
        ring.setAttribute("class", "w-sel__dot");
        selLayer.appendChild(ring);
      } else {
        selLayer.appendChild(line(p, "w-sel__edge"));
        selLayer.appendChild(line(p, "w-sel__fill"));
      }
    }
    for (var r = 0; r < size; r++) for (var c = 0; c < size; c++) cells[r][c].classList.remove("is-anchor");
    if (anchor) cells[anchor.r][anchor.c].classList.add("is-anchor");
    $("btn-cancel").hidden = !anchor;
  }

  function say(text, tone) {
    statusEl.textContent = text;
    statusEl.className = "w-status" + (tone ? " is-" + tone : "");
  }
  function cellName(r, c) { return puzzle.grid[r][c] + ", row " + (r + 1) + ", column " + (c + 1); }

  function straight(a, b) {
    var dr = b.r - a.r, dc = b.c - a.c;
    return !(dr === 0 && dc === 0) && (dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc));
  }

  function clearSelection() { anchor = null; preview = null; drag = null; renderSelection(); }

  function submit(a, b) {
    var path = [a.r, a.c, b.r, b.c], letters = W.spell(puzzle.grid, path);
    clearSelection();
    var hit = null;
    puzzle.words.forEach(function (e) { if (W.samePath(e.path, path)) hit = e; });
    if (!hit) { say("“" + letters + "” isn’t in the word bank.", "bad"); return; }
    if (found.indexOf(hit.word) !== -1) { say(hit.word + " is already found.", "soft"); return; }
    found.push(hit.word);
    save();
    renderFound();
    if (isDone()) say("All " + puzzle.words.length + " words found. Well done!", "quiet");   // read out; the message above shows it
    else say("Found " + hit.word + ". " + (puzzle.words.length - found.length) + " to go.", "good");
  }

  // a tap (or Enter) on one square: start a selection, finish it or cancel it
  function choose(r, c) {
    if (isDone()) { say("Every word is found. Press New puzzle for another board.", "soft"); return; }
    var here = { r: r, c: c };
    if (!anchor) {
      anchor = here; preview = null; renderSelection();
      say("First letter " + cellName(r, c) + ". Now choose the last letter.", "soft");
      return;
    }
    if (anchor.r === r && anchor.c === c) { clearSelection(); say("Selection cleared."); return; }
    if (!straight(anchor, here)) {
      say("Those letters aren’t in a straight line. Choose a letter across, down or diagonal from the first one.", "bad");
      return;
    }
    submit(anchor, here);
  }

  function showLineTo(r, c) {           // preview from the first letter to a hovered or focused square
    if (!anchor) return;
    var here = { r: r, c: c };
    preview = straight(anchor, here) ? [anchor.r, anchor.c, r, c] : null;
    renderSelection();
  }

  /* ---------- Focus (one Tab stop: the active square) ---------- */
  function setFocus(r, c, move, fromPointer) {
    r = Math.max(0, Math.min(size - 1, r)); c = Math.max(0, Math.min(size - 1, c));
    cells[focus.r][focus.c].tabIndex = -1;
    cells[focus.r][focus.c].removeAttribute("aria-selected");
    focus = { r: r, c: c };
    var el = cells[r][c];
    el.tabIndex = 0;
    el.setAttribute("aria-selected", "true");
    // no focus ring after a click or tap; the keyboard still shows it
    if (move) el.focus(fromPointer ? { preventScroll: true, focusVisible: false } : { preventScroll: true });
  }
  // keep the single Tab stop on whichever square gets focus (e.g. from a screen reader)
  boardEl.addEventListener("focusin", function (e) {
    var t = e.target;
    if (t.classList.contains("w-cell") && (+t.dataset.r !== focus.r || +t.dataset.c !== focus.c)) setFocus(+t.dataset.r, +t.dataset.c, false);
  });

  boardEl.addEventListener("keydown", function (e) {
    var r = focus.r, c = focus.c, k = e.key;
    if (k === "ArrowUp") r--; else if (k === "ArrowDown") r++;
    else if (k === "ArrowLeft") c--; else if (k === "ArrowRight") c++;
    else if (k === "Home") c = 0; else if (k === "End") c = size - 1;
    else if (k === "PageUp") r = 0; else if (k === "PageDown") r = size - 1;
    else if (k === "Enter" || k === " " || k === "Spacebar") { e.preventDefault(); choose(r, c); return; }
    else if (k === "Escape") { if (anchor || preview) { e.preventDefault(); clearSelection(); say("Selection cleared."); } return; }
    else return;
    e.preventDefault();
    setFocus(r, c, true);
    showLineTo(focus.r, focus.c);
  });

  /* ---------- Pointer: drag between the ends, or tap both ends ---------- */
  // the square under a point, from the board's own box, so it works while the pointer is captured
  function geometry() {
    var b = boardEl.getBoundingClientRect(), cs = getComputedStyle(boardEl);
    var left = b.left + parseFloat(cs.borderLeftWidth), top = b.top + parseFloat(cs.borderTopWidth);
    return { left: left, top: top, cell: (b.width - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth)) / size };
  }
  function cellAt(x, y, g) {
    var c = Math.floor((x - g.left) / g.cell), r = Math.floor((y - g.top) / g.cell);
    return r >= 0 && r < size && c >= 0 && c < size ? { r: r, c: c } : null;
  }
  // the end of a straight line from start towards the pointer, snapped to the nearest 45°
  function snapEnd(start, x, y, g) {
    var dx = (x - g.left) / g.cell - (start.c + 0.5), dy = (y - g.top) / g.cell - (start.r + 0.5);
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return { r: start.r, c: start.c };
    var oct = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
    var dc = Math.round(Math.cos(oct * Math.PI / 4)), dr = Math.round(Math.sin(oct * Math.PI / 4));
    var n = dr && dc ? Math.round((Math.abs(dx) + Math.abs(dy)) / 2) : Math.round(Math.abs(dr ? dy : dx));
    // stay on the board
    while (n > 0 && (start.r + dr * n < 0 || start.r + dr * n >= size || start.c + dc * n < 0 || start.c + dc * n >= size)) n--;
    return { r: start.r + dr * n, c: start.c + dc * n };
  }

  boardEl.addEventListener("pointerdown", function (e) {
    if (e.button !== 0 || drag) return;
    var g = geometry(), at = cellAt(e.clientX, e.clientY, g);
    if (!at) return;
    e.preventDefault();                               // no text selection or scrolling from the board
    setFocus(at.r, at.c, true, true);
    if (isDone()) { say("Every word is found. Press New puzzle for another board.", "soft"); return; }
    drag = { id: e.pointerId, start: at, end: at, moved: false, g: g };
    try { boardEl.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
  });
  boardEl.addEventListener("pointermove", function (e) {
    if (drag && e.pointerId === drag.id) {
      var end = snapEnd(drag.start, e.clientX, e.clientY, drag.g);
      if (end.r !== drag.start.r || end.c !== drag.start.c) drag.moved = true;
      drag.end = end;
      if (drag.moved) { preview = [drag.start.r, drag.start.c, end.r, end.c]; renderSelection(); }
      return;
    }
    // a mouse hovering after the first tap shows where the word would run
    if (anchor && e.pointerType === "mouse") {
      var at = cellAt(e.clientX, e.clientY, geometry());
      if (at) showLineTo(at.r, at.c);
    }
  });
  function endDrag(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null;
    if (cancelled) { preview = null; renderSelection(); return; }
    if (d.moved) {
      anchor = null;
      if (d.end.r === d.start.r && d.end.c === d.start.c) { preview = null; renderSelection(); return; }
      submit(d.start, d.end);
    } else {
      preview = null;
      choose(d.start.r, d.start.c);
    }
  }
  boardEl.addEventListener("pointerup", function (e) { endDrag(e, false); });
  boardEl.addEventListener("pointercancel", function (e) { endDrag(e, true); });
  boardEl.addEventListener("lostpointercapture", function (e) { if (drag && e.pointerId === drag.id) endDrag(e, true); });
  boardEl.addEventListener("pointerleave", function (e) {
    if (!drag && anchor && e.pointerType === "mouse") { preview = null; renderSelection(); }
  });
  boardEl.addEventListener("contextmenu", function (e) { if (drag) e.preventDefault(); });

  $("btn-cancel").addEventListener("click", function () {
    clearSelection(); say("Selection cleared.");
    cells[focus.r][focus.c].focus({ preventScroll: true });
  });

  /* ---------- New puzzle ---------- */
  function replaceBoard() {
    var next = freshPuzzle(puzzle.seed);
    if (!next) { say("A new board couldn't be built. Please try again.", "bad"); return; }
    puzzle = next; found = [];
    save(); setup();
    say("New board: " + puzzle.words.length + " words to find.", "good");
  }
  function showConfirm(on) {
    $("confirm").hidden = !on;
    $("btn-new").hidden = on;
    $("btn-new").setAttribute("aria-expanded", on ? "true" : "false");
  }
  $("btn-new").addEventListener("click", function () {
    if (found.length && !isDone()) {             // words found and the board unfinished: ask first
      $("confirm-text").textContent = "Start a new board? The " + found.length + (found.length === 1 ? " word" : " words") + " found on this one will be cleared.";
      showConfirm(true);
      $("confirm-no").focus();
      return;
    }
    replaceBoard();
  });
  $("confirm-yes").addEventListener("click", function () { showConfirm(false); replaceBoard(); $("btn-new").focus(); });
  $("confirm-no").addEventListener("click", function () { showConfirm(false); $("btn-new").focus(); });
  $("confirm").addEventListener("keydown", function (e) {
    if (e.key === "Escape") { showConfirm(false); $("btn-new").focus(); }
  });

  setup();
  save();
  if (found.length && !isDone()) say("Welcome back: " + found.length + " of " + puzzle.words.length + " found.");
  else if (isDone()) say("This board is finished. Press New puzzle for another.");

  // hooks for tests (tests/wordsearch-tests.html and manual checks)
  W.page = {
    puzzle: function () { return puzzle; },
    found: function () { return found.slice(); },
    select: function (a, b) { submit({ r: a[0], c: a[1] }, { r: b[0], c: b[1] }); }
  };
})();
