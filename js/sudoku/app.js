/*
 * Komorebi Sudoku — the page
 * ------------------------------------------------------------------
 * Loads the edition for today's date in Singapore (or ?date=YYYY-MM-DD
 * for an earlier day), draws the board and keeps the player's progress in
 * localStorage under SUDOKU_CONFIG.storageKey:
 *
 *   { version: 1, editions: { "<puzzle id>": {
 *       date, values: "81 digits, 0 = empty (givens included)",
 *       notes: [81 bitmasks, bit n = candidate n], done: bool,
 *       history: [undo steps], updated: ISO time } } }
 *
 * Each puzzle id ("v1:2026-12-06") keeps its own record, so a new day starts
 * fresh and earlier days keep their progress and undo history.
 */
(function () {
  "use strict";
  var S = window.KomorebiSudoku, CFG = window.SUDOKU_CONFIG;
  var STORE_VERSION = 1, HISTORY_LIMIT = 400;
  // the clock, replaceable in tests (e.g. KomorebiSudoku.now = function () { return new Date("…"); })
  S.now = S.now || function () { return new Date(); };

  function $(id) { return document.getElementById(id); }

  /* ---------- Which edition ---------- */
  var today = S.editionDate(S.now());
  var asked = new URLSearchParams(location.search).get("date");
  var date = (S.isDateKey(asked) && asked >= CFG.firstEdition && asked <= today) ? asked : today;
  var viewingPast = date !== today;
  var puzzle = S.puzzleFor(date);
  var givens = puzzle.givens.split("").map(Number);
  var solution = puzzle.solution.split("").map(Number);

  /* ---------- Saved state ---------- */
  function readStore() {
    try {
      var s = JSON.parse(localStorage.getItem(CFG.storageKey));
      if (s && s.version === STORE_VERSION && s.editions) return s;
    } catch (e) { /* unreadable: start a new store */ }
    return { version: STORE_VERSION, editions: {} };
  }
  function writeStore(fn) {
    var s = readStore(); fn(s);
    try { localStorage.setItem(CFG.storageKey, JSON.stringify(s)); } catch (e) { /* private mode or full: play on unsaved */ }
  }
  var saved = readStore().editions[puzzle.id];
  var values = givens.slice(), notes = new Array(81).fill(0), done = false, history = [];
  if (saved && typeof saved.values === "string" && saved.values.length === 81) {
    saved.values.split("").forEach(function (ch, i) { if (!givens[i]) values[i] = +ch || 0; });
    if (Array.isArray(saved.notes) && saved.notes.length === 81) notes = saved.notes.map(function (n) { return n | 0; });
    done = !!saved.done;
    history = Array.isArray(saved.history) ? saved.history : [];
  }
  function save() {
    writeStore(function (s) {
      s.editions[puzzle.id] = {
        date: date, values: values.join(""), notes: notes, done: done,
        history: history.slice(-HISTORY_LIMIT), updated: new Date().toISOString()
      };
    });
  }

  /* ---------- Header ---------- */
  $("edition-date").textContent = S.longDate(date);
  $("edition-level").textContent = puzzle.difficulty;
  $("edition-reused").hidden = puzzle.source !== "fallback";
  document.title = "Sudoku · " + S.longDate(date) + " · Komorebi";
  if (date > CFG.firstEdition) { $("link-prev").hidden = false; $("link-prev").href = "sudoku.html?date=" + S.addDays(date, -1); }
  if (viewingPast) $("link-today").hidden = false;

  /* ---------- Board ---------- */
  var board = $("board"), cells = [], sel = 0, notesMode = false;
  for (var r = 0; r < 9; r++) {
    var row = document.createElement("div");
    row.className = "s-row"; row.setAttribute("role", "row");
    for (var c = 0; c < 9; c++) {
      var i = r * 9 + c, cell = document.createElement("div");
      cell.className = "s-cell" + (givens[i] ? " is-given" : "");
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("tabindex", "-1");
      cell.setAttribute("aria-rowindex", r + 1);
      cell.setAttribute("aria-colindex", c + 1);
      if (givens[i]) cell.setAttribute("aria-readonly", "true");
      cell.dataset.i = i;
      row.appendChild(cell); cells.push(cell);
    }
    board.appendChild(row);
  }
  board.setAttribute("aria-rowcount", "9"); board.setAttribute("aria-colcount", "9");

  function noteList(m) { var out = []; for (var d = 1; d <= 9; d++) if (m & (1 << d)) out.push(d); return out; }
  function drawCell(i) {
    var cell = cells[i], v = values[i];
    cell.textContent = "";
    if (v) cell.textContent = v;
    else if (notes[i]) {
      var g = document.createElement("span"); g.className = "s-notes"; g.setAttribute("aria-hidden", "true");
      for (var d = 1; d <= 9; d++) { var sp = document.createElement("span"); sp.textContent = notes[i] & (1 << d) ? d : ""; g.appendChild(sp); }
      cell.appendChild(g);
    }
    var label = "Row " + (Math.floor(i / 9) + 1) + ", column " + (i % 9 + 1) + ": ";
    if (givens[i]) label += v + ", given";
    else if (v) label += v;
    else label += "empty" + (notes[i] ? ", notes " + noteList(notes[i]).join(" ") : "");
    cell.setAttribute("aria-label", label);
    cell.classList.toggle("is-entry", !givens[i] && !!v);
  }
  function drawAll() { for (var i = 0; i < 81; i++) drawCell(i); highlight(); drawKeys(); drawDone(); }

  function sameUnit(a, b) {
    var ra = Math.floor(a / 9), ca = a % 9, rb = Math.floor(b / 9), cb = b % 9;
    return ra === rb || ca === cb || (Math.floor(ra / 3) === Math.floor(rb / 3) && Math.floor(ca / 3) === Math.floor(cb / 3));
  }
  function highlight() {
    var v = values[sel];
    cells.forEach(function (cell, i) {
      var on = i === sel;
      cell.classList.toggle("is-selected", on);
      cell.classList.toggle("is-related", !on && sameUnit(i, sel));
      cell.classList.toggle("is-same", !on && !!v && values[i] === v);
      cell.setAttribute("aria-selected", on ? "true" : "false");
      cell.tabIndex = on ? 0 : -1;                       // one Tab stop for the whole board
    });
  }
  function select(i, focus) {
    sel = Math.max(0, Math.min(80, i));
    highlight();
    if (focus) cells[sel].focus();
  }
  function drawKeys() {
    var counts = new Array(10).fill(0);
    values.forEach(function (v) { if (v) counts[v]++; });
    document.querySelectorAll(".s-key").forEach(function (k) { k.classList.toggle("is-done", counts[+k.dataset.digit] >= 9); });
  }
  function drawDone() {
    board.classList.toggle("is-solved", done);
    $("edition-solved").hidden = !done;
  }

  /* ---------- Status ---------- */
  var status = $("status");
  function say(text, tone) {
    status.textContent = text;
    status.classList.toggle("is-good", tone === "good");
    status.classList.toggle("is-bad", tone === "bad");
  }

  /* ---------- Edits (each one undoable) ---------- */
  function apply(i, value, noteMask) {
    if (givens[i] || done) return false;
    if (values[i] === value && notes[i] === noteMask) return false;
    history.push({ i: i, v: values[i], n: notes[i], nv: value, nn: noteMask });
    if (history.length > HISTORY_LIMIT) history.shift();
    values[i] = value; notes[i] = noteMask;
    drawCell(i); highlight(); drawKeys();
    afterEdit();
    return true;
  }
  function enter(d) {
    var i = sel;
    if (givens[i]) { say("That square is part of the puzzle and can’t be changed."); return; }
    if (done) return;
    if (notesMode) {
      if (values[i]) { say("Notes go in empty squares. Erase the number first."); return; }
      apply(i, 0, notes[i] ^ (1 << d));
    } else {
      // a final number clears that square's candidates (undo brings them back)
      apply(i, values[i] === d ? 0 : d, 0);
    }
  }
  function erase() {
    var i = sel;
    if (givens[i] || done) return;
    apply(i, 0, 0);
  }
  function undo() {
    if (done) return;
    var step = history.pop();
    if (!step) { say("Nothing to undo."); return; }
    values[step.i] = step.v; notes[step.i] = step.n;
    drawCell(step.i); select(step.i); drawKeys();
    say("");
    save();
  }
  function afterEdit() {
    if (values.indexOf(0) < 0) check(true);
    else if (status.classList.contains("is-bad") || status.classList.contains("is-good")) say("");
    save();
  }

  /* ---------- Checking ---------- */
  function check(auto) {
    var wrong = 0, empty = 0;
    for (var i = 0; i < 81; i++) {
      if (!values[i]) empty++;
      else if (values[i] !== solution[i]) wrong++;
    }
    if (!wrong && !empty) {
      done = true; save(); drawDone(); highlight();
      say("Solved! Every row, column and box checks out. A new puzzle arrives at midnight.", "good");
      return;
    }
    if (wrong) {
      say(auto ? "The grid is full, but something doesn’t fit yet. Keep going." :
        "Something doesn’t fit: " + wrong + (wrong === 1 ? " number is" : " numbers are") + " in the wrong place.", "bad");
    } else {
      say("No mistakes so far. " + empty + (empty === 1 ? " square" : " squares") + " to go.", "good");
    }
  }

  /* ---------- Input ---------- */
  board.addEventListener("click", function (e) {
    var cell = e.target.closest(".s-cell");
    if (cell) select(+cell.dataset.i, true);
  });
  board.addEventListener("focusin", function (e) {
    var cell = e.target.closest(".s-cell");
    if (cell && +cell.dataset.i !== sel) select(+cell.dataset.i);
  });
  board.addEventListener("keydown", function (e) {
    var k = e.key, moved = null;
    if ((e.ctrlKey || e.metaKey) && (k === "z" || k === "Z")) { e.preventDefault(); undo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[1-9]$/.test(k)) { e.preventDefault(); enter(+k); return; }
    if (k === "Backspace" || k === "Delete" || k === "0") { e.preventDefault(); erase(); return; }
    if (k === "n" || k === "N") { e.preventDefault(); setNotes(!notesMode); return; }
    if (k === "ArrowUp") moved = sel >= 9 ? sel - 9 : sel;
    else if (k === "ArrowDown") moved = sel <= 71 ? sel + 9 : sel;
    else if (k === "ArrowLeft") moved = sel % 9 ? sel - 1 : sel;
    else if (k === "ArrowRight") moved = sel % 9 < 8 ? sel + 1 : sel;
    else if (k === "Home") moved = sel - (sel % 9);
    else if (k === "End") moved = sel - (sel % 9) + 8;
    if (moved !== null) { e.preventDefault(); select(moved, true); }
  });
  // the keypad and tools keep the selected square: they don't take focus on mouse down
  document.querySelectorAll(".s-key, .s-tool, .s-textbtn").forEach(function (b) {
    b.addEventListener("mousedown", function (e) { e.preventDefault(); });
  });
  $("keypad").addEventListener("click", function (e) {
    var key = e.target.closest(".s-key");
    if (key) enter(+key.dataset.digit);
  });
  function setNotes(on) {
    notesMode = on;
    $("btn-notes").setAttribute("aria-pressed", on ? "true" : "false");
    document.querySelector(".s-panel").classList.toggle("is-notes", on);
    say(on ? "Notes on: numbers go in as small candidates." : "Notes off.");
  }
  $("btn-notes").addEventListener("click", function () { setNotes(!notesMode); });
  $("btn-undo").addEventListener("click", undo);
  $("btn-erase").addEventListener("click", erase);
  $("btn-check").addEventListener("click", function () {
    if (done) { say("Already solved. A new puzzle arrives at midnight.", "good"); return; }
    check(false);
  });

  /* ---------- A new day while the page is open ---------- */
  var notice = $("new-edition"), timer = null;
  function hasProgress() { return values.some(function (v, i) { return v && !givens[i]; }) || notes.some(Boolean); }
  function checkEdition() {
    var now = S.editionDate(S.now());
    if (now === today) return;
    today = now;
    $("link-today").hidden = false;
    // an untouched board just moves on to the new day; otherwise the player decides
    if (!asked && !hasProgress() && !done) { location.replace("sudoku.html"); return; }
    notice.hidden = false;
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(function () { checkEdition(); schedule(); }, Math.min(S.msUntilNextEdition(S.now()) + 1000, 6 * 3600000));
  }
  window.addEventListener("focus", checkEdition);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { checkEdition(); schedule(); } });
  S.checkEdition = checkEdition;     // for tests
  schedule();

  /* ---------- Start ---------- */
  var firstEmpty = values.findIndex(function (v) { return !v; });
  sel = firstEmpty >= 0 ? firstEmpty : 0;
  drawAll();
  if (done) say("Solved! Every row, column and box checks out. A new puzzle arrives at midnight.", "good");
  if (viewingPast && !done) say("This is the puzzle for " + S.longDate(date) + ".");
})();
