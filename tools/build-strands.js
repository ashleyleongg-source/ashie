/*
 * Komorebi Strands — lay the word lists out on boards
 * ------------------------------------------------------------------
 * Reads tools/strands-source.js and writes js/strands/editions.js.
 * Run it from the project folder:
 *
 *   macOS:   osascript -l JavaScript tools/build-strands.js > js/strands/editions.js
 *   Node:    node tools/build-strands.js > js/strands/editions.js
 *
 * For each edition it
 *   1. draws the featured word as a walk from one edge to the opposite one,
 *   2. fills the rest of the board with walks for the theme words, so every
 *      square is used once and no two diagonal steps cross,
 *   3. writes the letters in, and
 *   4. flips words end to end until no word can be traced over any other
 *      squares, and keeps the board only if that works.
 *      Repeated letters can make a second order over the same squares (the two
 *      E's in REEDS); those are listed as `alt` routes, which the page accepts.
 * Each edition's layout comes from a seed built from its date, so the same
 * source always gives the same boards. Change `salt` on an entry (any text)
 * to try a different layout for that day.
 */
(function () {
  var isNode = typeof require === "function" && typeof process !== "undefined";
  var g = typeof globalThis !== "undefined" ? globalThis : this;
  g.window = g;
  function read(path) {
    if (isNode) return require("fs").readFileSync(path, "utf8");
    ObjC.import("Foundation");
    var s = $.NSString.stringWithContentsOfFileEncodingError(path, $.NSUTF8StringEncoding, null);
    if (!s || s.isNil()) throw new Error("Can't read " + path + " (run this from the project folder).");
    return ObjC.unwrap(s);
  }
  (0, eval)(read("tools/strands-source.js"));
  (0, eval)(read("js/strands/puzzle.js"));
  var S = g.KomorebiStrands, R = S.CONFIG.rows, C = S.CONFIG.cols;

  /* ---------- Seeded random numbers ---------- */
  function hashString(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shuffle(a, rand) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  var NB = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  function inside(r, c) { return r >= 0 && r < R && c >= 0 && c < C; }

  function layout(entry, rand) {
    var owner = [];                       // owner[r][c] = path index or -1
    for (var r = 0; r < R; r++) { owner.push([]); for (var c = 0; c < C; c++) owner[r].push(-1); }
    var diag = {};                        // diagonal steps taken, to stop crossings
    function dkey(a, b) { return [a[0] + "," + a[1], b[0] + "," + b[1]].sort().join("|"); }
    function crossesDiag(a, b) { return a[0] !== b[0] && a[1] !== b[1] && diag[dkey([a[0], b[1]], [b[0], a[1]])]; }
    function mark(cells, idx, on) {
      cells.forEach(function (x) { owner[x[0]][x[1]] = on ? idx : -1; });
      for (var i = 1; i < cells.length; i++) { var a = cells[i - 1], b = cells[i]; if (a[0] !== b[0] && a[1] !== b[1]) { if (on) diag[dkey(a, b)] = true; else delete diag[dkey(a, b)]; } }
    }
    var budget = 0;

    // a walk of exactly n squares through empty squares from `start`; `ok(end)` checks where it may end
    function walk(start, n, ok, distance) {
      var path = [start], used = {}; used[start[0] + "," + start[1]] = true;
      function step() {
        if (++budget > 60000) return false;
        var last = path[path.length - 1];
        if (path.length === n) return ok(last);
        if (distance && distance(last) > n - path.length) return false;
        var opts = shuffle(NB.slice(), rand);
        for (var i = 0; i < opts.length; i++) {
          var nr = last[0] + opts[i][0], nc = last[1] + opts[i][1], k = nr + "," + nc;
          if (!inside(nr, nc) || owner[nr][nc] !== -1 || used[k] || crossesDiag(last, [nr, nc])) continue;
          // a step that crosses this walk's own earlier diagonal
          var cross = false;
          if (last[0] !== nr && last[1] !== nc) {
            var o = dkey([last[0], nc], [nr, last[1]]);
            for (var j = 1; j < path.length; j++) if (dkey(path[j - 1], path[j]) === o) cross = true;
          }
          if (cross) continue;
          path.push([nr, nc]); used[k] = true;
          if (step()) return true;
          path.pop(); delete used[k];
        }
        return false;
      }
      return step() ? path : null;
    }

    // 1. the featured word, edge to edge
    var F = entry.featured.length, vertical = F >= R && (F < C || rand() < 0.5);
    if (F < C) throw new Error(entry.date + ": the featured word is shorter than the board is wide.");
    var start = vertical ? [0, Math.floor(rand() * C)] : [Math.floor(rand() * R), 0];
    var spine = walk(start, F,
      function (end) { return vertical ? end[0] === R - 1 : end[1] === C - 1; },
      function (at) { return vertical ? R - 1 - at[0] : C - 1 - at[1]; });
    if (!spine) return null;
    var paths = [{ word: entry.featured, featured: true, cells: spine }];
    mark(spine, 0, true);

    // 2. the theme words fill what's left
    var lens = entry.words.map(function (w) { return w.length; });
    function emptyGroups() {           // sizes of the connected groups of empty squares
      var seen = {}, sizes = [];
      for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) {
        if (owner[r][c] !== -1 || seen[r + "," + c]) continue;
        var stack = [[r, c]], n = 0; seen[r + "," + c] = true;
        while (stack.length) {
          var x = stack.pop(); n++;
          NB.forEach(function (d) { var nr = x[0] + d[0], nc = x[1] + d[1]; if (inside(nr, nc) && owner[nr][nc] === -1 && !seen[nr + "," + nc]) { seen[nr + "," + nc] = true; stack.push([nr, nc]); } });
        }
        sizes.push(n);
      }
      return sizes;
    }
    // can the remaining word lengths exactly fill these groups?
    function fits(sizes, left) {
      if (!sizes.length) return !left.length;
      var s = sizes[0], rest = sizes.slice(1);
      function pick(i, need, chosen) {
        if (need === 0) return fits(rest, left.filter(function (_, k) { return chosen.indexOf(k) === -1; }));
        for (var k = i; k < left.length; k++) if (left[k] <= need && pick(k + 1, need - left[k], chosen.concat(k))) return true;
        return false;
      }
      return pick(0, s, []);
    }
    var placedWord = [];
    function fill(left) {
      if (!left.length) return true;
      if (budget > 60000) return false;
      // the empty square with the fewest empty neighbours: some word must start or end there
      var best = null, bestN = 9;
      for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) {
        if (owner[r][c] !== -1) continue;
        var n = 0; NB.forEach(function (d) { var nr = r + d[0], nc = c + d[1]; if (inside(nr, nc) && owner[nr][nc] === -1) n++; });
        if (n < bestN || (n === bestN && rand() < 0.3)) { best = [r, c]; bestN = n; }
      }
      var order = shuffle(left.slice(), rand), tried = {};
      for (var i = 0; i < order.length; i++) {
        var wi = order[i], L = entry.words[wi].length;
        if (tried[L]) continue; tried[L] = true;
        for (var attempt = 0; attempt < 6; attempt++) {
          var cells = walk(best, L, function () { return true; });
          if (!cells) break;
          mark(cells, paths.length, true);
          var rest = left.filter(function (k) { return k !== wi; });
          if (fits(emptyGroups(), rest.map(function (k) { return entry.words[k].length; }))) {
            paths.push({ word: entry.words[wi], featured: false, cells: cells });
            placedWord.push(wi);
            if (fill(rest)) return true;
            paths.pop(); placedWord.pop();
          }
          mark(cells, paths.length, false);
        }
      }
      return false;
    }
    if (!fill(entry.words.map(function (_, i) { return i; }))) return null;

    // featured first, then the theme words in the order they were written
    return [paths[0]].concat(entry.words.map(function (w) { return paths.filter(function (p) { return p.word === w; })[0]; }));
  }

  // 3. letters: each word may read from either end of its walk (flips[i] reverses path i)
  function letter(paths, flips) {
    var grid = [];
    for (var r = 0; r < R; r++) grid.push(new Array(C));
    var ps = paths.map(function (p, i) {
      var cells = flips[i] ? p.cells.slice().reverse() : p.cells.slice();
      cells.forEach(function (x, k) { grid[x[0]][x[1]] = p.word[k]; });
      return { word: p.word, featured: p.featured, cells: cells };
    });
    return { grid: grid.map(function (row) { return row.join(""); }), paths: ps };
  }
  // the words that can also be traced over squares outside their own path
  function badWords(l) {
    var bad = [];
    l.paths.forEach(function (p, i) {
      var own = S.cellSet(p.cells);
      if (S.routes(l.grid, p.word, 40).some(function (r) { return S.cellSet(r) !== own; })) bad.push(i);
    });
    return bad;
  }
  // 4. flip reading directions to remove second routes: try flipping a troublesome word or
  // one touching it, and keep the change unless it makes things worse
  function settle(shape, rand) {
    var n = shape.length, flips = shape.map(function () { return rand() < 0.5; });
    var touching = shape.map(function (p, i) {
      var mine = {}; p.cells.forEach(function (x) { mine[S.key(x)] = true; });
      return shape.map(function (q, j) {
        return j !== i && q.cells.some(function (y) { return p.cells.some(function (x) { return S.isNeighbour(x, y); }); }) ? j : -1;
      }).filter(function (j) { return j >= 0; });
    });
    var l = letter(shape, flips), bad = badWords(l);
    for (var step = 0; step < 90 && bad.length; step++) {
      var w = bad[Math.floor(rand() * bad.length)], opts = [w].concat(touching[w]), k = opts[Math.floor(rand() * opts.length)];
      flips[k] = !flips[k];
      var l2 = letter(shape, flips), bad2 = badWords(l2);
      if (bad2.length <= bad.length) { l = l2; bad = bad2; } else flips[k] = !flips[k];
    }
    return bad.length ? null : l;
  }

  var out = [], report = [], failures = [];
  var only = isNode ? process.argv[2] : null;   // optional: build one date (node only)
  STRANDS_SOURCE.forEach(function (entry) {
    if (only && entry.date !== only) return;
    var rand = mulberry32(hashString("komorebi-strands:" + entry.date + ":" + (entry.salt || ""))), ed = null, tries = 0;
    while (!ed && tries < 400) {
      tries++;
      var shape = layout(entry, rand);
      if (!shape) continue;
      var l = settle(shape, rand);
      if (!l) continue;
      var cand = {
        id: "strands-" + entry.date, date: entry.date, title: entry.title, clue: entry.clue,
        grid: l.grid,
        paths: l.paths.map(function (p, i) { return { id: "p" + (i + 1), word: p.word, featured: p.featured, cells: p.cells }; })
      };
      // list the other orders over a word's own squares (repeated letters); routes over other squares fail the check
      cand.paths.forEach(function (p) {
        var own = p.cells.map(S.key).join(" "), set = S.cellSet(p.cells);
        var alt = S.routes(cand.grid, p.word, 40).filter(function (r) { return S.cellSet(r) === set && r.map(S.key).join(" ") !== own; });
        if (alt.length) p.alt = alt;
      });
      if (S.validateEdition(cand).ok) ed = cand;
    }
    if (!ed) { failures.push(entry.date + " (" + entry.title + "): no board found after " + tries + " tries. Change a word or add a salt."); return; }
    report.push(entry.date + " " + entry.title + ": " + tries + " tries");
    out.push(ed);
  });

  if (failures.length) throw new Error("\n" + failures.join("\n"));
  function fmt(ed) {
    var cells = function (p) { return "[" + p.cells.map(function (c) { return "[" + c[0] + "," + c[1] + "]"; }).join(", ") + "]"; };
    return "  { id: " + JSON.stringify(ed.id) + ", date: " + JSON.stringify(ed.date) + ",\n" +
      "    title: " + JSON.stringify(ed.title) + ", clue: " + JSON.stringify(ed.clue) + ",\n" +
      "    grid: [" + ed.grid.map(function (r) { return JSON.stringify(r); }).join(", ") + "],\n" +
      "    paths: [\n" + ed.paths.map(function (p) {
        return "      { id: " + JSON.stringify(p.id) + ", word: " + JSON.stringify(p.word) + (p.featured ? ", featured: true" : ", featured: false") + ", cells: " + cells(p) +
          (p.alt ? ",\n        alt: [" + p.alt.map(function (a) { return cells({ cells: a }); }).join(", ") + "]" : "") + " }";
      }).join(",\n") + "\n    ] }";
  }
  var text = "/*\n * Komorebi Strands — the daily editions\n * ------------------------------------------------------------------\n" +
    " * Written by tools/build-strands.js from tools/strands-source.js. To change a\n" +
    " * word list, edit the source and run the build again; then run\n" +
    " * tools/check-strands.js. Cells are [row, column] from the top left, counting\n" +
    " * from 0, in reading order. " + out.length + " editions, " + out[0].date + " to " + out[out.length - 1].date + ".\n */\n" +
    "window.STRANDS_EDITIONS = [\n" + out.map(fmt).join(",\n") + "\n];\n";
  if (isNode) { process.stdout.write(text); process.stderr.write(report.join("\n") + "\n"); }
  else { console.log(report.join("\n")); g.__out = text; }
})();
// osascript prints the value of the last line
typeof __out !== "undefined" ? __out : "";
