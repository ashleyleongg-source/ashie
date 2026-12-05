/*
 * Komorebi Wordsearch — building and checking boards
 * ------------------------------------------------------------------
 * No drawing here: js/wordsearch/app.js renders whatever this file returns.
 *
 * A puzzle is plain data, saved as it is in localStorage:
 *
 *   { id: "under-the-sea:k3x9q1", version: 1, theme: "under-the-sea",
 *     title: "Under the Sea", size: 14, seed: "k3x9q1",
 *     grid: ["MPKCORAL…", …],                  // size rows of size letters
 *     words: [{ word: "ANEMONE", path: [r0, c0, r1, c1] }, …] }   // A–Z order
 *
 * A path runs from the first letter to the last, in one of the eight compass
 * directions. Rows and columns count from 0.
 *
 * generate(themeKey, seed) is deterministic: the same theme and seed always
 * build the same board. It places the longest words first, picks a straight
 * path for each from the shuffled candidates (crossings allowed where the
 * letters agree, spreading the words across all eight directions), fills the
 * empty squares, then scans the board. A word that turns up a second time by
 * chance is broken up by refilling the loose letters it uses; if that cannot
 * be done the board is started again. The attempts are bounded, and the
 * caller falls back to a bundled board if every attempt fails.
 */
(function (root) {
  "use strict";

  var VERSION = 1;
  var MAX_ATTEMPTS = 80, MAX_REPAIRS = 40;
  // [row step, column step]: across, down, the four diagonals and their reverses
  var DIRS = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];
  var ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  function normalise(word) { return String(word == null ? "" : word).toUpperCase().replace(/[^A-Z]/g, ""); }

  /* ---------- Seeded random numbers ---------- */
  function hashString(s) {                       // FNV-1a, 32 bit
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, rand) {
    for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; }
    return list;
  }
  function newSeed() {
    var n;
    try { n = root.crypto.getRandomValues(new Uint32Array(1))[0]; }
    catch (e) { n = Math.floor(Math.random() * 4294967296); }
    return n.toString(36);
  }

  /* ---------- Themes ---------- */
  function themeFor(key) {
    var cfg = root.WORDSEARCH_CONFIG || {};
    return (cfg.themes || {})[key] || null;
  }
  // { ok, words (normalised, A–Z order), problems }
  function checkTheme(theme) {
    var problems = [];
    if (!theme) return { ok: false, words: [], problems: ["No such theme."] };
    var size = theme.size | 0, words = (theme.words || []).map(normalise), seen = {};
    if (size < 5 || size > 30) problems.push("The board size must be between 5 and 30.");
    if (!words.length) problems.push("The word list is empty.");
    words.forEach(function (w, i) {
      var raw = theme.words[i];
      if (w.length < 3) problems.push("“" + raw + "” needs at least 3 letters.");
      if (w.length > size) problems.push("“" + raw + "” is longer than the board (" + size + ").");
      if (seen[w]) problems.push("“" + w + "” is in the list twice.");
      seen[w] = true;
    });
    words.forEach(function (a) {
      words.forEach(function (b) {
        if (a !== b && (b.indexOf(a) !== -1 || b.indexOf(reverse(a)) !== -1)) problems.push("“" + a + "” sits inside “" + b + "”, so it can't have a single path.");
      });
    });
    var letters = words.join("").length;
    if (letters > size * size) problems.push("The words have more letters than the board has squares.");
    return { ok: !problems.length, words: words.slice().sort(), problems: problems };
  }
  function reverse(s) { return s.split("").reverse().join(""); }

  /* ---------- Paths ---------- */
  // the squares from one end to the other, or null if the ends aren't in a straight line
  function pathCells(path, size) {
    var r0 = path[0], c0 = path[1], r1 = path[2], c1 = path[3];
    if ([r0, c0, r1, c1].some(function (n) { return n !== (n | 0) || n < 0 || (size && n >= size); })) return null;
    var dr = r1 - r0, dc = c1 - c0;
    if (dr && dc && Math.abs(dr) !== Math.abs(dc)) return null;
    var n = Math.max(Math.abs(dr), Math.abs(dc)), sr = Math.sign(dr), sc = Math.sign(dc), out = [];
    for (var k = 0; k <= n; k++) out.push([r0 + sr * k, c0 + sc * k]);
    return out;
  }
  // one key for a path and its reverse, so the two count as one occurrence
  function pathKey(path) {
    var a = path[0] + "," + path[1], b = path[2] + "," + path[3];
    return a < b ? a + "-" + b : b + "-" + a;
  }
  function samePath(p, q) { return pathKey(p) === pathKey(q); }
  function spell(grid, path) {
    var cells = pathCells(path, grid.length);
    return cells ? cells.map(function (rc) { return grid[rc[0]][rc[1]]; }).join("") : "";
  }

  /* ---------- Scanning ---------- */
  // every place the word can be read, in all eight directions; a path and its reverse once
  function findAll(grid, word) {
    var size = grid.length, n = word.length, found = {}, out = [];
    for (var r = 0; r < size; r++) for (var c = 0; c < size; c++) {
      if (grid[r][c] !== word[0]) continue;
      for (var d = 0; d < 8; d++) {
        var dr = DIRS[d][0], dc = DIRS[d][1], er = r + dr * (n - 1), ec = c + dc * (n - 1);
        if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
        var k = 1;
        while (k < n && grid[r + dr * k][c + dc * k] === word[k]) k++;
        if (k < n) continue;
        var p = [r, c, er, ec], key = pathKey(p);
        if (!found[key]) { found[key] = true; out.push(p); }
      }
    }
    return out;
  }

  /* ---------- Building ---------- */
  function generate(themeKey, seed) {
    var theme = themeFor(themeKey), check = checkTheme(theme);
    if (!check.ok) return null;
    seed = String(seed);
    var rand = mulberry32(hashString("komorebi-wordsearch:v" + VERSION + ":" + themeKey + ":" + seed));
    var size = theme.size, words = check.words;
    var pool = words.join("") + ALPHABET + ALPHABET;    // filler leans towards the bank's own letters

    for (var attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      var board = build(words, size, rand);
      if (!board) continue;
      var grid = board.grid;
      for (var i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = pool[Math.floor(rand() * pool.length)];
      if (!repair(grid, board.owned, board.paths, words, size, pool, rand)) continue;
      var puzzle = {
        id: themeKey + ":" + seed, version: VERSION, theme: themeKey, title: theme.title, size: size, seed: seed,
        grid: rows(grid, size),
        words: words.map(function (w) { return { word: w, path: board.paths[w] }; })
      };
      if (validatePuzzle(puzzle).ok) return puzzle;
    }
    return null;
  }

  function build(words, size, rand) {
    var grid = new Array(size * size).fill(""), owned = new Array(size * size).fill(false), paths = {}, used = [0, 0, 0, 0, 0, 0, 0, 0];
    // longest first; words of equal length in a shuffled order
    var order = shuffle(words.slice(), rand).sort(function (a, b) { return b.length - a.length; });
    for (var w = 0; w < order.length; w++) {
      var word = order[w], n = word.length, byDir = [[], [], [], [], [], [], [], []];
      for (var d = 0; d < 8; d++) {
        var dr = DIRS[d][0], dc = DIRS[d][1];
        for (var r = 0; r < size; r++) for (var c = 0; c < size; c++) {
          var er = r + dr * (n - 1), ec = c + dc * (n - 1);
          if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
          var ok = true, cross = 0;
          for (var k = 0; k < n && ok; k++) {
            var ch = grid[(r + dr * k) * size + c + dc * k];
            if (ch && ch !== word[k]) ok = false; else if (ch) cross++;
          }
          if (ok && cross < n) byDir[d].push([r, c, er, ec, cross]);
        }
      }
      // the least-used direction that has room, so the board mixes all eight
      var dirs = shuffle([0, 1, 2, 3, 4, 5, 6, 7], rand).filter(function (d) { return byDir[d].length; });
      if (!dirs.length) return null;
      dirs.sort(function (a, b) { return used[a] - used[b]; });
      var cands = shuffle(byDir[dirs[0]], rand);
      // now and then prefer a crossing, which leaves room for the words still to come
      if (rand() < 0.45) {
        var crossing = cands.filter(function (p) { return p[4] > 0; });
        if (crossing.length) cands = crossing;
      }
      var pick = cands[0], p = pick.slice(0, 4);
      used[dirs[0]]++;
      pathCells(p).forEach(function (rc, k) { grid[rc[0] * size + rc[1]] = word[k]; owned[rc[0] * size + rc[1]] = true; });
      paths[word] = p;
    }
    return { grid: grid, owned: owned, paths: paths };
  }

  // refill loose letters that spell a word a second time; false if a repeat uses only placed letters
  function repair(grid, owned, paths, words, size, pool, rand) {
    for (var round = 0; round < MAX_REPAIRS; round++) {
      var g = rows(grid, size), clean = true;
      for (var i = 0; i < words.length; i++) {
        var extra = findAll(g, words[i]).filter(function (p) { return !samePath(p, paths[words[i]]); });
        for (var j = 0; j < extra.length; j++) {
          clean = false;
          var loose = pathCells(extra[j]).filter(function (rc) { return !owned[rc[0] * size + rc[1]]; });
          if (!loose.length) return false;
          var rc = loose[Math.floor(rand() * loose.length)];
          grid[rc[0] * size + rc[1]] = ALPHABET[Math.floor(rand() * 26)];
        }
      }
      if (clean) return true;
    }
    return false;
  }

  function rows(flat, size) {
    var out = [];
    for (var r = 0; r < size; r++) out.push(flat.slice(r * size, r * size + size).join(""));
    return out;
  }

  /* ---------- Checking a saved or bundled puzzle ---------- */
  // { ok, problems }: the right shape, each path spells its word, and each word appears exactly once
  function validatePuzzle(p) {
    var problems = [];
    if (!p || typeof p !== "object") return { ok: false, problems: ["Not a puzzle."] };
    var size = p.size | 0, grid = p.grid;
    if (!Array.isArray(grid) || grid.length !== size || !grid.every(function (row) { return typeof row === "string" && row.length === size && /^[A-Z]+$/.test(row); }))
      return { ok: false, problems: ["The grid isn't " + size + " rows of " + size + " letters."] };
    if (!Array.isArray(p.words) || !p.words.length) return { ok: false, problems: ["No words."] };
    var seen = {};
    p.words.forEach(function (entry) {
      var w = entry && entry.word;
      if (typeof w !== "string" || !/^[A-Z]{3,}$/.test(w)) { problems.push("A word isn't A–Z letters."); return; }
      if (seen[w]) problems.push(w + " is listed twice.");
      seen[w] = true;
      if (!Array.isArray(entry.path) || !pathCells(entry.path, size)) { problems.push(w + " has no straight path."); return; }
      if (spell(grid, entry.path) !== w) problems.push(w + "'s path spells " + spell(grid, entry.path) + ".");
      var all = findAll(grid, w);
      if (all.length !== 1) problems.push(w + " appears " + all.length + " times.");
      else if (!samePath(all[0], entry.path)) problems.push(w + " is somewhere other than its path.");
    });
    return { ok: !problems.length, problems: problems };
  }

  root.KomorebiWordsearch = {
    VERSION: VERSION, DIRS: DIRS,
    normalise: normalise, themeFor: themeFor, checkTheme: checkTheme,
    generate: generate, validatePuzzle: validatePuzzle, newSeed: newSeed,
    pathCells: pathCells, pathKey: pathKey, samePath: samePath, spell: spell, findAll: findAll
  };
})(typeof window !== "undefined" ? window : this);
