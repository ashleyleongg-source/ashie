/*
 * Komorebi Daily Case — page logic (mystery.html)
 * ------------------------------------------------------------------
 * Picks the case to show (today's edition in the configured time zone, a
 * dated edition from the archive, or the practice case), renders it, and
 * keeps each case's progress in localStorage under its own case id:
 *   komorebi.mystery.v1 → { settings: {…}, cases: { <caseId>: progress } }
 * Progress = grid marks, undo history, accusation choices, hints used,
 * wrong guesses and whether the case is solved. Opening one case never
 * touches another case's progress.
 */
(function () {
  "use strict";
  var M = window.KomorebiMystery;
  var CFG = window.KOMOREBI_MYSTERY_CONFIG || {};
  var TZ = CFG.timeZone || "Asia/Singapore";
  var provider = (M.providers || {})[CFG.provider || "local"] || M.providers.local;
  var ART = "assets/img/mystery/";
  var STORE_KEY = "komorebi.mystery.v1";
  var UNDO_LIMIT = 80;

  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k];
      else if (k === "class") n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c != null) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function art(file, cls) {
    var img = el("img", { src: ART + file, alt: "", "aria-hidden": "true", class: cls || "" });
    img.addEventListener("error", function () { img.style.visibility = "hidden"; }, { once: true });
    return img;
  }

  /* ---------- Storage ---------- */
  function readDb() {
    var d;
    try { d = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { d = null; }
    d = d && typeof d === "object" ? d : {};
    d.cases = d.cases || {}; d.settings = d.settings || {};
    return d;
  }
  var db = readDb();
  function blankState() { return { marks: {}, undo: [], accusation: { who: "", where: "", why: "" }, hints: 0, attempts: 0, completed: false, completedAt: null }; }
  function loadState(id) {
    var s = db.cases[id] || {}, b = blankState();
    Object.keys(b).forEach(function (k) { if (s[k] !== undefined) b[k] = s[k]; });
    return b;
  }
  /* Re-read before writing, and only replace this case's entry, so a second
     tab working on another edition never loses its progress. */
  function persist() {
    var fresh = readDb();
    fresh.cases[current.id] = st;
    fresh.settings = db.settings;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(fresh)); } catch (e) { /* storage blocked or full */ }
    db = fresh;
  }
  function statusOf(id) {
    var s = db.cases[id];
    if (!s) return "Not started";
    if (s.completed) return "Solved";
    return (s.marks && Object.keys(s.marks).length) || (s.accusation && (s.accusation.who || s.accusation.where || s.accusation.why)) ? "In progress" : "Not started";
  }

  /* ---------- Which case? ---------- */
  var params = new URLSearchParams(location.search);
  var today = M.editionDate(new Date(), TZ);
  var current = null, mode = "today", notices = [];

  if (params.get("case") === "practice") {
    current = provider.getPractice(); mode = "practice";
    if (!current) notices.push("There’s no practice case yet. Here’s today’s case instead.");
  } else if (params.has("date")) {
    var asked = params.get("date");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(asked)) notices.push("That link has an unreadable date, so here’s today’s case.");
    else if (asked > today) notices.push("The " + M.longDate(asked) + " case hasn’t been released yet. It arrives at midnight (" + TZ + ").");
    else {
      current = provider.getEdition(asked);
      mode = asked === today ? "today" : "archive";
      if (!current) notices.push("No Komorebi case was published on " + M.longDate(asked) + ".");
    }
  }
  if (!current) {
    mode = "today";
    current = provider.getEdition(today);
    if (!current) {
      current = provider.latestEdition(today);
      mode = "latest";
      notices.push(current
        ? "Today’s case (" + M.longDate(today) + ") isn’t available yet. Here’s the most recent one, from " + M.longDate(current.edition) + "."
        : "Today’s case (" + M.longDate(today) + ") isn’t available yet, and there are no earlier cases.");
    }
  }

  function showNotice(nodes) {
    var box = $("notice");
    box.textContent = "";
    nodes.forEach(function (n) { box.appendChild(typeof n === "string" ? document.createTextNode(n) : n); });
    box.hidden = !nodes.length;
  }
  if (notices.length) showNotice([notices.join(" ")]);

  /* ---------- Header links ---------- */
  $("back-link").href = CFG.dashboardUrl || "index.html#puzzles";
  var official = $("link-official");
  official.href = CFG.officialUrl || "https://murdle.com/";
  official.textContent = CFG.officialLabel || "Play today’s official Murdle ↗";
  official.setAttribute("aria-label", official.textContent.replace("↗", "").trim() + " (opens the official site in a new tab)");
  $("link-today").hidden = mode === "today";
  if (mode === "practice") $("link-practice").setAttribute("aria-current", "page");

  if (!current) {
    $("case-title").textContent = "No case available";
    $("main").hidden = true;
    return;
  }

  var problems = M.validate(current);
  if (problems.length && window.console) console.warn("Komorebi Daily Case: " + current.id + " failed its checks:", problems);

  var st = loadState(current.id);
  var cats = current.categories;
  var n = cats.people.items.length;
  var idx = M.index(current);
  var sol = problems.length ? null : M.solution(current);
  function nameOf(id) { return idx[id].item.name; }

  /* ---------- Header ---------- */
  function editionNumber(c) {
    var all = provider.listEditions("9999-12-31").slice().reverse();
    var i = all.indexOf(c);
    return i >= 0 ? i + 1 : null;
  }
  function renderHeader() {
    var no = current.practice ? null : editionNumber(current);
    $("case-kicker").textContent = current.practice ? "Practice case"
      : "Komorebi Daily Case" + (no ? " · No. " + no : "") + (mode === "archive" ? " · From the archive" : mode === "latest" ? " · Latest available" : "");
    $("case-title").textContent = current.title;
    document.title = current.title + " · Komorebi Daily Case";
    var meta = $("case-meta");
    meta.textContent = "";
    meta.appendChild(document.createTextNode(current.practice ? "For first-time players" : M.longDate(current.edition)));
    if (!current.practice) {
      meta.appendChild(el("span", { class: "m-dot", "aria-hidden": "true", text: "·" }));
      meta.appendChild(document.createTextNode(current.difficulty));
    }
    meta.appendChild(el("span", { class: "m-dot", "aria-hidden": "true", text: "·" }));
    var s = st.completed ? "Solved" : statusOf(current.id);
    meta.appendChild(el("span", { class: "m-badge" + (st.completed ? " m-badge--solved" : ""), text: st.completed ? "Solved ✓" : s }));
    var attr = $("case-attribution");
    var credit = current.attribution || provider.attribution;
    attr.hidden = !credit;
    if (credit) attr.textContent = credit;
  }

  /* ---------- Case file and evidence ---------- */
  $("case-intro").textContent = current.intro;
  // a case may name its own spot illustration (case.art, in assets/img/mystery/); the tea pavilion is the default
  if (current.art) document.querySelector(".m-file__art").src = ART + current.art;
  var evPanel = $("evidence-panel");
  var evButtons = Array.prototype.slice.call(document.querySelectorAll(".m-evidence__card"));
  evButtons.forEach(function (b) {
    b.addEventListener("click", function () {
      var open = b.getAttribute("aria-expanded") === "true";
      evButtons.forEach(function (o) { o.setAttribute("aria-expanded", "false"); });
      if (open) { evPanel.hidden = true; return; }
      b.setAttribute("aria-expanded", "true");
      var cat = cats[b.dataset.cat];
      evPanel.textContent = "";
      evPanel.setAttribute("aria-label", cat.label);
      evPanel.appendChild(el("h3", { text: cat.label }));
      evPanel.appendChild(el("ul", { class: "m-evidence__list" }, cat.items.map(function (it) {
        return el("li", {}, [art(it.art), el("span", {}, [el("b", { text: it.name }), it.note || ""])]);
      })));
      evPanel.hidden = false;
    });
  });

  /* ---------- Clues ---------- */
  var clueEls = current.clues.map(function (c, i) {
    var li = el("li", { "data-clue": String(i) }, [el("span", { text: c.text })]);
    if (c.rule.type === "culprit" || c.rule.type === "notCulprit") li.classList.add("is-culprit");
    $("clue-list").appendChild(li);
    return li;
  });

  /* ---------- Grid model ---------- */
  var BLOCKS = [
    { id: "pm", col: "people", row: "motives", c0: 0, r0: 0 },
    { id: "lm", col: "places", row: "motives", c0: n, r0: 0 },
    { id: "pl", col: "people", row: "places", c0: 0, r0: n }
  ];
  function blockName(b) { return cats[b.col].label + " × " + cats[b.row].label; }
  var cells = [], cellByKey = {}, cellAt = {};
  function cellKey(colId, rowId) { return colId + "|" + rowId; }
  function pairKey(a, b) {
    var ca = idx[a].cat, cb = idx[b].cat;
    for (var i = 0; i < BLOCKS.length; i++) {
      if (BLOCKS[i].col === ca && BLOCKS[i].row === cb) return cellKey(a, b);
      if (BLOCKS[i].col === cb && BLOCKS[i].row === ca) return cellKey(b, a);
    }
    return null;
  }
  function markOf(k) { var m = st.marks[k]; return m ? m.v : ""; }

  var board = $("board");
  var wrap = board.closest(".m-boardwrap");
  wrap.style.setProperty("--n", n);
  wrap.style.setProperty("--n2", 2 * n);
  if (n >= 5) wrap.classList.add("is-large");

  function place(node, c1, c2, r1, r2) {
    node.style.gridColumn = c1 + " / " + c2;
    node.style.gridRow = r1 + " / " + r2;
    board.appendChild(node);
    return node;
  }
  // grid lines: column 1 = row categories, 2 = row labels, 3.. = cells;
  // row 1 = column categories, 2 = column labels, 3.. = cells
  var C0 = 3, R0 = 3;
  place(el("div", { class: "m-cat m-cat--people", "aria-hidden": "true" }, [cats.people.label]), C0, C0 + n, 1, 2);
  place(el("div", { class: "m-cat m-cat--places", "aria-hidden": "true" }, [cats.places.label]), C0 + n, C0 + 2 * n, 1, 2);
  place(el("div", { class: "m-cat m-cat--row m-cat--motives", "aria-hidden": "true" }, [cats.motives.label]), 1, 2, R0, R0 + n);
  place(el("div", { class: "m-cat m-cat--row m-cat--places", "aria-hidden": "true" }, [cats.places.label]), 1, 2, R0 + n, R0 + 2 * n);

  var colHeads = {}, rowHeads = {};
  [["people", 0], ["places", n]].forEach(function (g) {
    cats[g[0]].items.forEach(function (it, i) {
      colHeads[g[0] + ":" + it.id] = place(el("div", { class: "m-head", "aria-hidden": "true" }, [art(it.art), el("span", { text: it.name })]),
        C0 + g[1] + i, C0 + g[1] + i + 1, 2, 3);
    });
  });
  [["motives", 0], ["places", n]].forEach(function (g) {
    cats[g[0]].items.forEach(function (it, i) {
      rowHeads[g[0] + ":" + it.id] = place(el("div", { class: "m-rowhead", "aria-hidden": "true" }, [art(it.art), el("span", { text: it.name })]),
        2, 3, R0 + g[1] + i, R0 + g[1] + i + 1);
    });
  });

  BLOCKS.forEach(function (b) {
    cats[b.row].items.forEach(function (rowIt, ri) {
      cats[b.col].items.forEach(function (colIt, ci) {
        var k = cellKey(colIt.id, rowIt.id);
        var btn = el("button", { type: "button", class: "m-cell", tabindex: "-1", "data-key": k });
        var c = { key: k, block: b, ci: ci, ri: ri, col: colIt.id, row: rowIt.id, gc: b.c0 + ci, gr: b.r0 + ri, btn: btn,
          colHead: colHeads[b.col + ":" + colIt.id], rowHead: rowHeads[b.row + ":" + rowIt.id] };
        place(btn, C0 + c.gc, C0 + c.gc + 1, R0 + c.gr, R0 + c.gr + 1);
        cells.push(c); cellByKey[k] = c; cellAt[c.gr + "," + c.gc] = c;
      });
    });
    place(el("div", { class: "m-frame", "aria-hidden": "true" }), C0 + b.c0, C0 + b.c0 + n, R0 + b.r0, R0 + b.r0 + n);
  });
  place(el("div", { class: "m-frame", "aria-hidden": "true" }), C0, C0 + n, 2, 3);
  place(el("div", { class: "m-frame", "aria-hidden": "true" }), C0 + n, C0 + 2 * n, 2, 3);
  place(el("div", { class: "m-frame m-frame--labels", "aria-hidden": "true" }), 2, 3, R0, R0 + n);
  place(el("div", { class: "m-frame m-frame--labels", "aria-hidden": "true" }), 2, 3, R0 + n, R0 + 2 * n);

  function lineOf(c, axis) {   // the cells in c's row ("row") or column ("col") within its block
    return cells.filter(function (o) { return o.block === c.block && (axis === "row" ? o.ri === c.ri : o.ci === c.ci); });
  }

  /* ---------- Conflicts ---------- */
  function findConflicts() {
    var bad = {}, issues = 0;
    BLOCKS.forEach(function (b) {
      for (var i = 0; i < n; i++) {
        ["row", "col"].forEach(function (axis) {
          var line = cells.filter(function (o) { return o.block === b && (axis === "row" ? o.ri === i : o.ci === i); });
          var ticks = line.filter(function (o) { return markOf(o.key) === "o"; });
          var crosses = line.filter(function (o) { return markOf(o.key) === "x"; });
          if (ticks.length > 1) { issues++; ticks.forEach(function (o) { bad[o.key] = true; }); }
          if (crosses.length === n) { issues++; crosses.forEach(function (o) { bad[o.key] = true; }); }
        });
      }
    });
    // across blocks: if a–b and b–c are matches, a–c can't be ruled out
    cats.people.items.forEach(function (p) {
      cats.places.items.forEach(function (l) {
        cats.motives.items.forEach(function (m) {
          var pl = pairKey(p.id, l.id), lm = pairKey(l.id, m.id), pm = pairKey(p.id, m.id);
          var t = [[pl, lm, pm], [pl, pm, lm], [pm, lm, pl]];
          t.forEach(function (x) {
            if (markOf(x[0]) === "o" && markOf(x[1]) === "o" && markOf(x[2]) === "x") { issues++; x.forEach(function (k) { bad[k] = true; }); }
          });
        });
      });
    });
    return { keys: bad, count: issues };
  }

  /* ---------- Rendering marks ---------- */
  var STATE_WORD = { "": "blank", x: "ruled out", o: "match" };
  function labelFor(c, conflict) {
    return nameOf(c.col) + " and " + nameOf(c.row) + ": " + STATE_WORD[markOf(c.key)] + (conflict ? ", conflicts with another mark" : "");
  }
  function renderMarks() {
    var conf = findConflicts();
    cells.forEach(function (c) {
      var v = markOf(c.key), m = st.marks[c.key];
      c.btn.textContent = "";
      if (v) c.btn.appendChild(el("span", { class: "m-mark m-mark--" + v, "aria-hidden": "true", text: v === "o" ? "✓" : "×" }));
      c.btn.classList.toggle("is-auto", !!(m && m.a));
      c.btn.classList.toggle("is-conflict", !!conf.keys[c.key]);
      c.btn.setAttribute("aria-label", labelFor(c, !!conf.keys[c.key]));
    });
    $("conflicts").textContent = conf.count
      ? "Some marks contradict each other (highlighted in red). Change one of them to resolve it."
      : "";
    $("btn-undo").disabled = !st.undo.length;
    $("btn-clear").disabled = !Object.keys(st.marks).length;
    renderHeader();
  }

  /* ---------- Marking ---------- */
  var autoBox = $("auto-rule");
  autoBox.checked = db.settings.autoRuleOut !== undefined ? !!db.settings.autoRuleOut : CFG.autoRuleOut !== false;
  autoBox.addEventListener("change", function () { db.settings.autoRuleOut = autoBox.checked; persist(); });

  function pushUndo() {
    st.undo.push(JSON.stringify(st.marks));
    if (st.undo.length > UNDO_LIMIT) st.undo.shift();
  }
  function ruleOutAround(c) {     // fill blanks only; explicit marks stay as they are
    lineOf(c, "row").concat(lineOf(c, "col")).forEach(function (o) {
      if (o !== c && !st.marks[o.key]) st.marks[o.key] = { v: "x", a: c.key };
    });
  }
  function dropAutoFrom(k) {
    var removed = [];
    Object.keys(st.marks).forEach(function (o) { if (st.marks[o].a === k) { delete st.marks[o]; removed.push(o); } });
    // a cell may still be ruled out by another ✓ in its row or column
    removed.forEach(function (o) {
      var oc = cellByKey[o];
      var other = lineOf(oc, "row").concat(lineOf(oc, "col")).find(function (t) { return t.key !== k && markOf(t.key) === "o"; });
      if (other) st.marks[o] = { v: "x", a: other.key };
    });
  }
  function cycle(c) {
    var v = markOf(c.key);
    var next = v === "" ? "x" : v === "x" ? "o" : "";
    pushUndo();                       // the whole change, auto marks included, is one undo step
    if (v === "o") dropAutoFrom(c.key);
    if (next) st.marks[c.key] = { v: next }; else delete st.marks[c.key];
    if (next === "o" && autoBox.checked) ruleOutAround(c);
    clearHint();
    persist();
    renderMarks();
    $("cell-status").textContent = labelFor(c, c.btn.classList.contains("is-conflict"));
  }

  /* ---------- Focus and keyboard ---------- */
  var focusCell = cells[0];
  function setFocus(c, move) {
    if (focusCell) focusCell.btn.tabIndex = -1;
    focusCell = c; c.btn.tabIndex = 0;
    if (move) c.btn.focus();
  }
  setFocus(cells[0], false);
  board.addEventListener("click", function (e) {
    var b = e.target.closest(".m-cell"); if (!b) return;
    var c = cellByKey[b.dataset.key];
    setFocus(c, false);
    cycle(c);
  });
  board.addEventListener("keydown", function (e) {
    var b = e.target.closest(".m-cell"); if (!b) return;
    var c = cellByKey[b.dataset.key], t = null;
    var moves = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
    if (moves[e.key]) t = cellAt[(c.gr + moves[e.key][0]) + "," + (c.gc + moves[e.key][1])];
    else if (e.key === "Home") t = lineOf(c, "row")[0];
    else if (e.key === "End") { var row = lineOf(c, "row"); t = row[row.length - 1]; }
    else return;
    e.preventDefault();
    if (t) setFocus(t, true);
  });
  board.addEventListener("focusin", function (e) {
    var b = e.target.closest(".m-cell"); if (!b) return;
    var c = cellByKey[b.dataset.key];
    if (c !== focusCell) setFocus(c, false);
    board.querySelectorAll(".is-lit").forEach(function (h) { h.classList.remove("is-lit"); });
    c.colHead.classList.add("is-lit"); c.rowHead.classList.add("is-lit");
  });
  board.addEventListener("focusout", function () {
    board.querySelectorAll(".is-lit").forEach(function (h) { h.classList.remove("is-lit"); });
  });

  /* ---------- Undo, clear ---------- */
  $("btn-undo").addEventListener("click", function () {
    if (!st.undo.length) return;
    st.marks = JSON.parse(st.undo.pop());
    clearHint(); persist(); renderMarks();
    $("cell-status").textContent = "Undone.";
  });
  $("btn-clear").addEventListener("click", function () {
    if (!Object.keys(st.marks).length) return;
    pushUndo();
    st.marks = {};
    clearHint(); persist(); renderMarks();
    $("cell-status").textContent = "Grid cleared. Undo brings it back.";
  });

  /* ---------- Hints ----------
     A hint points at a clue or a deduction the player can make next.
     It never fills a square or names the culprit. */
  function clearHint() {
    $("hint-box").textContent = "";
    clueEls.forEach(function (li) { li.classList.remove("is-hinted"); });
    cells.forEach(function (c) { c.btn.classList.remove("is-hinted"); });
  }
  function pointAt(text, clueIdx, cellKeys) {
    clearHint();
    $("hint-box").textContent = text;
    (clueIdx || []).forEach(function (i) { clueEls[i].classList.add("is-hinted"); });
    (cellKeys || []).forEach(function (k) { if (cellByKey[k]) cellByKey[k].btn.classList.add("is-hinted"); });
  }
  // clues are marked with blossoms, not numbers, so a hint names a clue by
  // its opening words (and the clue's row is highlighted)
  function clueRef(i) {
    var words = current.clues[i].text.split(/\s+/);
    var start = words.slice(0, 3).join(" ").replace(/[.,;:!?]+$/, "");
    return "\u201c" + start + (words.length > 3 ? "\u2026" : "") + "\u201d";
  }
  function truth(a, b) { return sol.group[a] === sol.group[b]; }
  function cluesMentioning(a, b) {
    var out = [];
    current.clues.forEach(function (cl, i) {
      var items = M.ruleItems(cl.rule);
      if (items.indexOf(a) >= 0 || items.indexOf(b) >= 0) out.push(i);
    });
    return out;
  }
  function nextHint() {
    if (!sol) return { text: "Hints aren’t available for this case." };
    // 1. a mark that doesn't fit the clues
    var wrong = cells.find(function (c) { var v = markOf(c.key); return v && (v === "o") !== truth(c.col, c.row); });
    if (wrong) return { text: "One of your marks in the row for " + nameOf(wrong.row) + " (" + blockName(wrong.block) + ") doesn’t fit the clues. Check it again." };
    // 2. a clue that says something directly and isn't marked yet
    for (var i = 0; i < current.clues.length; i++) {
      var r = current.clues[i].rule;
      if (r.type !== "same" && r.type !== "different") continue;
      var k = pairKey(r.a, r.b), want = r.type === "same" ? "o" : "x";
      if (markOf(k) !== want)
        return { text: (Object.keys(st.marks).length ? "Look at " : "Start with ") + clueRef(i) + ": it links " + nameOf(r.a) + " and " + nameOf(r.b) + " directly.", clues: [i], cells: [k] };
    }
    // 3. a row or column with one square left
    for (var j = 0; j < cells.length; j++) {
      var c = cells[j];
      if (markOf(c.key)) continue;
      var axes = ["row", "col"];
      for (var a = 0; a < 2; a++) {
        var line = lineOf(c, axes[a]);
        var others = line.filter(function (o) { return o !== c; });
        if (others.every(function (o) { return markOf(o.key) === "x"; }))
          return { text: "In the " + blockName(c.block) + " block, " + nameOf(axes[a] === "row" ? c.row : c.col) + " has only one option left.", cells: [c.key] };
        if (others.some(function (o) { return markOf(o.key) === "o"; }))
          return { text: (axes[a] === "row" ? nameOf(c.row) : nameOf(c.col)) + " already has a ✓ in the " + blockName(c.block) + " block, so the rest of that line can be ruled out.", cells: [c.key] };
      }
    }
    // 4. combine two blocks: if A goes with B, then A and C relate as B and C do
    var found = null;
    cats.people.items.some(function (p) {
      return cats.places.items.some(function (l) {
        return cats.motives.items.some(function (m) {
          var ids = [p.id, l.id, m.id];
          for (var x = 0; x < 3; x++) {
            var A = ids[x], B = ids[(x + 1) % 3], C = ids[(x + 2) % 3];
            var ab = pairKey(A, B), bc = pairKey(B, C), ac = pairKey(A, C);
            if (markOf(ab) === "o" && markOf(bc) && !markOf(ac)) {
              found = { text: nameOf(A) + " goes with " + nameOf(B) + ", and you’ve marked " + nameOf(B) + " against " + nameOf(C) + ". What does that tell you about " + nameOf(A) + " and " + nameOf(C) + "?", cells: [ac] };
              return true;
            }
          }
          return false;
        });
      });
    });
    if (found) return found;
    // 5. the grid is complete: time to use the culprit clues
    var complete = cells.every(function (c) { return !truth(c.col, c.row) || markOf(c.key) === "o"; });
    var culpritClues = [];
    current.clues.forEach(function (cl, i) { if (cl.rule.type === "culprit" || cl.rule.type === "notCulprit") culpritClues.push(i); });
    if (complete) return { text: "Your grid is complete. Now use the highlighted clue" + (culpritClues.length > 1 ? "s" : "") + " to decide who did it, then make your accusation.", clues: culpritClues };
    // 6. otherwise, nudge towards a clue about an unfinished pair
    var open = cells.find(function (c) { return !markOf(c.key); });
    var about = open ? cluesMentioning(open.col, open.row) : [];
    return { text: open ? "Think about " + nameOf(open.col) + " and " + nameOf(open.row) + (about.length ? ". Start with " + clueRef(about[0]) + "." : ". Rule out what the clues make impossible.") : "Keep going: read the clues again.", clues: about.slice(0, 1), cells: open ? [open.key] : [] };
  }
  $("btn-hint").addEventListener("click", function () {
    var h = nextHint();
    st.hints += 1;
    persist();
    pointAt(h.text, h.clues, h.cells);
    renderHeader();
  });

  /* ---------- Accusation ---------- */
  var sel = { who: $("acc-who"), where: $("acc-where"), why: $("acc-why") };
  var catFor = { who: "people", where: "places", why: "motives" };
  Object.keys(sel).forEach(function (f) {
    cats[catFor[f]].items.forEach(function (it) { sel[f].appendChild(el("option", { value: it.id, text: it.name })); });
    sel[f].value = st.accusation[f] || "";
    sel[f].addEventListener("change", function () {
      st.accusation[f] = sel[f].value;
      sel[f].removeAttribute("aria-invalid");
      persist(); renderHeader();
    });
  });
  var feedback = $("feedback");
  function showResolution(focus) {
    var a = current.answer;
    $("resolution-answer").textContent = nameOf(a.who) + " · " + nameOf(a.where) + " · " + nameOf(a.why);
    $("resolution-text").textContent = current.resolution;
    var bits = [];
    if (st.completedAt) bits.push("Solved " + new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: TZ }).format(new Date(st.completedAt)));
    bits.push(st.hints === 1 ? "1 hint" : st.hints + " hints");
    bits.push(st.attempts === 1 ? "1 wrong guess" : st.attempts + " wrong guesses");
    $("resolution-stats").textContent = bits.join(" · ");
    $("resolution").hidden = false;
    if (focus) $("resolution").focus();
  }
  $("accuse-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var missing = Object.keys(sel).filter(function (f) { return !sel[f].value; });
    Object.keys(sel).forEach(function (f) { if (sel[f].value) sel[f].removeAttribute("aria-invalid"); else sel[f].setAttribute("aria-invalid", "true"); });
    feedback.classList.remove("is-good");
    if (missing.length) {
      feedback.textContent = "Choose " + missing.map(function (f) { return f + "?"; }).join(", ").replace(/, ([^,]*)$/, " and $1") + " before checking.";
      sel[missing[0]].focus();
      return;
    }
    var a = current.answer;
    if (sel.who.value === a.who && sel.where.value === a.where && sel.why.value === a.why) {
      if (!st.completed) { st.completed = true; st.completedAt = new Date().toISOString(); }
      persist();
      feedback.classList.add("is-good");
      feedback.textContent = "Case solved! " + nameOf(a.who) + " did it.";
      renderHeader();
      showResolution(true);
    } else {
      st.attempts += 1;
      persist();
      feedback.textContent = "Not quite. That accusation doesn’t fit every clue. Your grid is saved, so keep deducing.";
    }
  });

  /* ---------- Archive ---------- */
  var dlg = $("archive");
  $("link-archive").addEventListener("click", function () {
    db = readDb();
    var list = $("archive-list");
    list.textContent = "";
    var eds = provider.listEditions(today);
    if (!eds.length) list.appendChild(el("li", { text: "No editions yet." }));
    eds.forEach(function (c) {
      var s = statusOf(c.id);
      var a = el("a", { href: c.edition === today ? "mystery.html" : "mystery.html?date=" + c.edition }, [
        el("span", { text: c.title }),
        el("small", { text: M.longDate(c.edition) + (c.edition === today ? " · today" : "") + " · " + c.difficulty }),
        el("span", { class: "m-badge" + (s === "Solved" ? " m-badge--solved" : ""), text: s })
      ]);
      if (c === current) a.setAttribute("aria-current", "page");
      list.appendChild(el("li", {}, [a]));
    });
    var pr = provider.getPractice();
    if (pr) {
      var ps = statusOf(pr.id);
      var pa = el("a", { href: "mystery.html?case=practice" }, [el("span", { text: pr.title }), el("small", { text: "Practice case" }),
        el("span", { class: "m-badge" + (ps === "Solved" ? " m-badge--solved" : ""), text: ps })]);
      if (pr === current) pa.setAttribute("aria-current", "page");
      list.appendChild(el("li", {}, [pa]));
    }
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
  });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });

  /* ---------- Midnight release ---------- */
  function checkNewEdition() {
    var now = M.editionDate(new Date(), TZ);
    if (now === today) return;
    if (mode === "today" || mode === "latest") {
      showNotice(["A new Komorebi case is out. ", el("a", { href: "mystery.html", text: "Open today’s case" }), ". Your progress on this one is saved."]);
      $("link-today").hidden = false;
    }
    today = now;
  }
  (function schedule() {
    var ms = M.msUntilNextEdition(new Date(), TZ);
    setTimeout(function () { checkNewEdition(); schedule(); }, Math.min(ms + 500, 2147483000));
  })();
  document.addEventListener("visibilitychange", function () { if (!document.hidden) checkNewEdition(); });

  /* ---------- Start ---------- */
  renderMarks();
  if (st.completed) {
    feedback.classList.add("is-good");
    feedback.textContent = "You’ve solved this case.";
    showResolution(false);
  }
  // for checks and debugging in the console
  window.KomorebiMysteryPage = { caseId: current.id, mode: mode, today: function () { return today; }, state: function () { return st; } };
})();
