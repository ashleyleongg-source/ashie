/*
 * Komorebi Strands — the page
 * ------------------------------------------------------------------
 * Opens the edition for today's date in Singapore (or ?date=YYYY-MM-DD for
 * an earlier one), draws the board and handles tracing:
 *
 *   drag      press a letter and move through its neighbours; release to submit
 *   tap       tap letters one at a time, then Submit (tap the last letter, or
 *             the one before it, to step back)
 *   keyboard  arrows move, Space adds or removes a letter, Enter submits,
 *             Escape clears
 *
 * All three go through the same addLetter() and submit().
 *
 * Progress is kept in localStorage under STRANDS_CONFIG.storageKey, one
 * record per edition, so a new day never touches an earlier one:
 *
 *   { version: 1, editions: { "strands-2026-12-05": {
 *       found: ["p2", "p1"], hint: "p4" | null, done: false, updated: ISO time } } }
 */
(function () {
  "use strict";
  var S = window.KomorebiStrands, CFG = S.CONFIG, LIST = window.STRANDS_EDITIONS || [];
  var STORE_VERSION = 1, SVGNS = "http://www.w3.org/2000/svg", R = CFG.rows, C = CFG.cols;
  // the clock, replaceable in tests (KomorebiStrands.now = function () { return new Date("…"); })
  S.now = S.now || function () { return new Date(); };

  function $(id) { return document.getElementById(id); }
  var boardEl = $("board"), pathsEl = $("paths"), tilesEl = $("tiles"), statusEl = $("status");

  /* ---------- Which edition ---------- */
  var today = S.editionDate(S.now());
  var asked = new URLSearchParams(location.search).get("date");
  var ed = null, missingToday = false;
  if (S.isDateKey(asked) && asked <= today) ed = S.editionFor(LIST, asked);
  if (!ed) {
    ed = S.editionFor(LIST, today);
    if (!ed) { missingToday = true; ed = S.latestOnOrBefore(LIST, today); }
  }
  if (!ed || !S.validateEdition(ed).ok) {
    $("edition-date").textContent = "Today’s puzzle couldn’t be loaded. Please try again later.";
    return;
  }
  var isToday = ed.date === today;
  var byId = {};
  ed.paths.forEach(function (p) { byId[p.id] = p; });

  /* ---------- Saved state ---------- */
  function readStore() {
    try {
      var s = JSON.parse(localStorage.getItem(CFG.storageKey));
      if (s && s.version === STORE_VERSION && s.editions) return s;
    } catch (e) { /* unreadable: start a new store */ }
    return { version: STORE_VERSION, editions: {} };
  }
  var saved = readStore().editions[ed.id] || {};
  var found = (Array.isArray(saved.found) ? saved.found : []).filter(function (id, i, a) { return byId[id] && a.indexOf(id) === i; });
  var hint = byId[saved.hint] && found.indexOf(saved.hint) === -1 ? saved.hint : null;
  function isDone() { return found.length === ed.paths.length; }
  function save() {
    var s = readStore();
    s.editions[ed.id] = { found: found, hint: hint, done: isDone(), updated: new Date().toISOString() };
    try { localStorage.setItem(CFG.storageKey, JSON.stringify(s)); } catch (e) { /* private mode or full: play on unsaved */ }
  }

  /* ---------- Header ---------- */
  $("theme-title").textContent = ed.title;
  $("clue").textContent = ed.clue;
  $("edition-date").textContent = S.longDate(ed.date);
  var prev = null;
  LIST.forEach(function (e) { if (e.date < ed.date && (!prev || e.date > prev.date)) prev = e; });
  if (prev) { $("link-prev").href = "strands.html?date=" + prev.date; $("link-prev").hidden = false; }
  if (!isToday && !missingToday) $("link-today").hidden = false;
  if (missingToday) {
    $("notice-text").textContent = "There’s no puzzle scheduled for " + S.longDate(today) + ". Here’s the latest one, from " + S.longDate(ed.date) + ".";
    $("notice-btn").hidden = true;
    $("notice").hidden = false;
  }
  document.title = ed.title + " · Strands · Komorebi";

  /* ---------- Board ---------- */
  var cells = [], owner = {};            // owner["r,c"] = path id, for found squares
  for (var r = 0; r < R; r++) {
    var row = document.createElement("div");
    row.className = "st-row"; row.setAttribute("role", "row");
    cells.push([]);
    for (var c = 0; c < C; c++) {
      var tile = document.createElement("div"); tile.className = "st-tile"; tilesEl.appendChild(tile);
      var cell = document.createElement("div");
      cell.className = "st-cell"; cell.setAttribute("role", "gridcell");
      cell.textContent = ed.grid[r][c];
      cell.dataset.r = r; cell.dataset.c = c; cell.tabIndex = -1;
      row.appendChild(cell); cells[r].push(cell);
    }
    boardEl.appendChild(row);
  }

  var sel = [];                          // the word being traced: [[r, c], …]
  var focus = [0, 0];

  function same(a, b) { return a[0] === b[0] && a[1] === b[1]; }
  function indexIn(list, cell) { for (var i = 0; i < list.length; i++) if (same(list[i], cell)) return i; return -1; }
  function title(word) { return word.charAt(0) + word.slice(1).toLowerCase(); }

  function polyline(list, cls) {
    if (list.length === 1) list = [list[0], list[0]];     // one letter: a zero-length line, drawn as a round dot
    var pl = document.createElementNS(SVGNS, "polyline");
    pl.setAttribute("points", list.map(function (x) { return (x[1] + 0.5) + "," + (x[0] + 0.5); }).join(" "));
    pl.setAttribute("class", cls);
    return pl;
  }

  function render() {
    owner = {};
    found.forEach(function (id) { byId[id].cells.forEach(function (x) { owner[S.key(x)] = id; }); });
    var hinted = {};
    if (hint) byId[hint].cells.forEach(function (x) { hinted[S.key(x)] = true; });

    pathsEl.innerHTML = "";
    found.forEach(function (id) {
      var p = byId[id];
      pathsEl.appendChild(polyline(p.cells, "st-path " + (p.featured ? "st-path--featured" : "st-path--found")));
    });
    if (sel.length) pathsEl.appendChild(polyline(sel, "st-path st-path--active"));

    for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) {
      var k = r + "," + c, el = cells[r][c], id = owner[k], inSel = indexIn(sel, [r, c]) !== -1;
      el.classList.toggle("is-found", !!id && !byId[id].featured);
      el.classList.toggle("is-featured", !!id && byId[id].featured);
      el.classList.toggle("is-active", inSel);
      el.classList.toggle("is-hint", !!hinted[k]);
      el.setAttribute("aria-selected", inSel ? "true" : "false");
      el.setAttribute("aria-label", ed.grid[r][c] + ", row " + (r + 1) + ", column " + (c + 1) +
        (id ? ", found in " + byId[id].word + (byId[id].featured ? " (featured)" : "") : inSel ? ", in your word" : hinted[k] ? ", part of the hinted word" : ""));
    }

    // the word so far
    var word = sel.map(function (x) { return ed.grid[x[0]][x[1]]; }).join("");
    $("selection").innerHTML = word ? "" : '<span class="st-selection__empty">Trace or tap letters</span>';
    if (word) $("selection").textContent = word.split("").join(" ");
    $("btn-submit").disabled = sel.length < 2 || isDone();
    $("btn-clear").disabled = !sel.length;

    // progress
    $("count").textContent = found.length + " / " + ed.paths.length;
    $("found-label").textContent = "Words found";
    var list = $("found"); list.innerHTML = "";
    found.forEach(function (id) {
      var p = byId[id], li = document.createElement("li");
      li.className = p.featured ? "is-featured" : "";
      li.innerHTML = '<span class="st-found__mark" aria-hidden="true"></span><span class="st-found__word"></span>';
      li.lastChild.textContent = title(p.word) + (p.featured ? " · featured" : "");
      list.appendChild(li);
    });
    var done = isDone();
    $("done").hidden = !done;
    $("done").textContent = done ? "Puzzle complete: all " + ed.paths.length + " found, including " + title(featuredPath().word) + "." : "";
    $("edition-done").hidden = !done;
    $("btn-hint").hidden = done;                     // a finished board: the message takes their place
    document.querySelector(".st-current").hidden = done;
    boardEl.classList.toggle("is-done", done);
  }
  function featuredPath() { return ed.paths.filter(function (p) { return p.featured; })[0]; }

  function say(text, tone) {
    statusEl.textContent = text;
    statusEl.className = "st-status" + (tone ? " is-" + tone : "");
  }

  /* ---------- One set of rules for taps, drags and keys ---------- */
  // how: "tap", "key" or "drag". Returns true if the word changed.
  function addLetter(cell, how) {
    if (isDone()) return false;
    if (owner[S.key(cell)]) { if (how !== "drag") say("That letter is already part of a found word."); return false; }
    var i = indexIn(sel, cell), last = sel[sel.length - 1];
    if (i !== -1) {
      // stepping back: the letter before the last one, or (tap and keys) the last one itself
      if (i === sel.length - 2 || (i === sel.length - 1 && how !== "drag")) { sel.splice(i + 1 - (i === sel.length - 1 ? 1 : 0)); render(); return true; }
      if (how !== "drag") say("Each letter can be used only once in a word.");
      return false;
    }
    if (!sel.length || S.isNeighbour(last, cell)) { sel.push(cell); render(); return true; }
    if (how === "drag") return false;
    sel = [cell]; render(); return true;     // a tap away from the word starts a new one
  }

  function clearSel(quiet) { sel = []; render(); if (!quiet) say("Cleared."); }

  function submit() {
    if (isDone() || !sel.length) return;
    var word = sel.map(function (x) { return ed.grid[x[0]][x[1]]; }).join(""), traced = sel.slice();
    sel = [];
    if (word.length < 4) { render(); say("Too short: words have at least 4 letters.", "bad"); return; }
    var hit = null;
    ed.paths.forEach(function (p) { if (p.word === word && S.matches(p, traced)) hit = p; });
    if (!hit) {
      var foundWord = found.some(function (id) { return byId[id].word === word; });
      render();
      say(foundWord ? word + " is already found." : "“" + word + "” isn’t one of today’s theme words.", foundWord ? "soft" : "bad");
      return;
    }
    if (found.indexOf(hit.id) !== -1) { render(); say(hit.word + " is already found.", "soft"); return; }
    found.push(hit.id);
    if (hint === hit.id) hint = null;
    save(); render();
    if (isDone()) say("Puzzle complete! All " + ed.paths.length + " found.", "quiet");   // read out; the message shows it
    else if (hit.featured) say("Featured path! " + hit.word + " runs right across the board.", "gold");
    else say("Found " + hit.word + ". " + (ed.paths.length - found.length) + " to go.", "good");
  }

  /* ---------- Hint ---------- */
  $("btn-hint").addEventListener("click", function () {
    if (isDone()) return;
    if (hint && found.indexOf(hint) === -1) { say("The dotted letters still hold a theme word.", "soft"); return; }
    var next = ed.paths.filter(function (p) { return !p.featured && found.indexOf(p.id) === -1; })[0] ||
               ed.paths.filter(function (p) { return found.indexOf(p.id) === -1; })[0];
    hint = next.id;
    save(); render();
    say("Hint: a theme word is outlined with dots. Find its order.", "soft");
  });
  $("btn-submit").addEventListener("click", submit);
  $("btn-clear").addEventListener("click", function () { clearSel(); });

  /* ---------- Keyboard: one Tab stop, arrows move ---------- */
  function setFocus(r, c, move, fromPointer) {
    r = Math.max(0, Math.min(R - 1, r)); c = Math.max(0, Math.min(C - 1, c));
    cells[focus[0]][focus[1]].tabIndex = -1;
    focus = [r, c];
    cells[r][c].tabIndex = 0;
    if (move) cells[r][c].focus(fromPointer ? { preventScroll: true, focusVisible: false } : { preventScroll: true });
  }
  boardEl.addEventListener("focusin", function (e) {
    var t = e.target;
    if (t.classList.contains("st-cell")) setFocus(+t.dataset.r, +t.dataset.c, false);
  });
  boardEl.addEventListener("keydown", function (e) {
    var r = focus[0], c = focus[1], k = e.key;
    if (k === "ArrowUp") r--; else if (k === "ArrowDown") r++;
    else if (k === "ArrowLeft") c--; else if (k === "ArrowRight") c++;
    else if (k === "Home") c = 0; else if (k === "End") c = C - 1;
    else if (k === " " || k === "Spacebar") { e.preventDefault(); addLetter([r, c], "key"); return; }
    else if (k === "Enter") { e.preventDefault(); submit(); return; }
    else if (k === "Escape") { if (sel.length) { e.preventDefault(); clearSel(); } return; }
    else return;
    e.preventDefault();
    setFocus(r, c, true);
  });

  /* ---------- Pointer: drag through letters, or tap them ---------- */
  function geometry() {
    var b = boardEl.getBoundingClientRect();
    return { left: b.left, top: b.top, w: b.width / C, h: b.height / R };
  }
  // the square under a point; `inner` keeps to the middle of each square, so a diagonal drag
  // passing near a corner doesn't catch the squares beside it
  function cellAt(x, y, g, inner) {
    var fx = (x - g.left) / g.w, fy = (y - g.top) / g.h, c = Math.floor(fx), r = Math.floor(fy);
    if (r < 0 || r >= R || c < 0 || c >= C) return null;
    if (inner && Math.hypot(fx - c - 0.5, fy - r - 0.5) > 0.42) return null;
    return [r, c];
  }
  var gesture = null;
  boardEl.addEventListener("pointerdown", function (e) {
    if (e.button !== 0 || gesture) return;
    var g = geometry(), at = cellAt(e.clientX, e.clientY, g, false);
    if (!at) return;
    e.preventDefault();
    setFocus(at[0], at[1], true, true);
    gesture = { id: e.pointerId, g: g, start: at, before: sel.slice(), moved: false };
    try { boardEl.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
  });
  boardEl.addEventListener("pointermove", function (e) {
    if (!gesture || e.pointerId !== gesture.id) return;
    var at = cellAt(e.clientX, e.clientY, gesture.g, true);
    if (!at || (!gesture.moved && same(at, gesture.start))) return;
    if (!gesture.moved) {
      gesture.moved = true;
      // a drag starts a new word at its first letter, unless it carries on from the word's last letter
      var last = sel[sel.length - 1];
      if (!last || !same(last, gesture.start)) { sel = []; if (!addLetter(gesture.start, "drag")) { render(); return; } }
    }
    addLetter(at, "drag");
  });
  function endGesture(e, cancelled) {
    if (!gesture || e.pointerId !== gesture.id) return;
    var gs = gesture; gesture = null;
    if (cancelled) { sel = gs.before; render(); return; }     // a cancelled gesture changes nothing
    if (gs.moved) { if (sel.length > 1) submit(); else render(); }
    else addLetter(gs.start, "tap");
  }
  boardEl.addEventListener("pointerup", function (e) { endGesture(e, false); });
  boardEl.addEventListener("pointercancel", function (e) { endGesture(e, true); });
  boardEl.addEventListener("lostpointercapture", function (e) { if (gesture && e.pointerId === gesture.id) endGesture(e, true); });

  /* ---------- A new day while the page is open ---------- */
  function checkEdition() {
    var now = S.editionDate(S.now());
    if (now === today) return;
    today = now;
    if (isToday || missingToday) {           // the board on screen was "today's": offer the new one, keep this one
      $("notice-text").textContent = "New daily puzzle available";
      $("notice-btn").hidden = false;
      $("notice").hidden = false;
    }
  }
  S.checkEdition = checkEdition;
  window.addEventListener("focus", checkEdition);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) checkEdition(); });
  (function tick() { setTimeout(function () { checkEdition(); tick(); }, Math.min(S.msUntilNextEdition(S.now()) + 500, 30 * 60e3)); })();

  setFocus(0, 0, false);
  render();
  if (isDone()) say("This puzzle is complete.", "quiet");
  else if (found.length) say("Welcome back: " + found.length + " of " + ed.paths.length + " found." + (hint ? " Your hint is still outlined." : ""));

  // hooks for tests
  S.page = {
    edition: function () { return ed; },
    found: function () { return found.slice(); },
    hint: function () { return hint; },
    trace: function (list, how) { sel = []; list.forEach(function (x) { addLetter(x, how || "tap"); }); submit(); },
    add: function (x, how) { return addLetter(x, how || "tap"); },
    selection: function () { return sel.slice(); },
    submit: submit
  };
})();
