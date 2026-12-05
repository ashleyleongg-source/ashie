/*
 * Komorebi Sudoku — daily puzzle source
 * ------------------------------------------------------------------
 * Every edition is a calendar date in Singapore ("YYYY-MM-DD"). A new
 * edition starts at midnight in SUDOKU_CONFIG.timeZone, wherever the
 * player is. The board for a date comes from, in order:
 *
 *   1. PINNED[date]      a board fixed by hand (or kept from an older
 *                        generator), as 81 characters, "0" for blanks;
 *   2. the generator     whose `from` date is the latest on or before
 *                        the edition date (GENERATORS below). It is
 *                        seeded from the date only, so every browser
 *                        builds the same board;
 *   3. FALLBACKS         prevalidated boards, used only if generation
 *                        fails validation or runs out of time. The page
 *                        labels these "Reused board".
 *
 * Every board is checked before it is shown: 81 cells, legal givens,
 * exactly one solution, and solvable with Easy techniques (naked and
 * hidden singles), which is how difficulty is assigned.
 *
 * Changing the generator: never edit an existing version. Add a new
 * entry to GENERATORS with a `from` date in the future, so boards that
 * were already published keep coming out the same.
 */
(function (root) {
  "use strict";

  var CONFIG = root.SUDOKU_CONFIG = root.SUDOKU_CONFIG || {
    timeZone: "Asia/Singapore",   // the edition changes at midnight here
    firstEdition: "2026-12-05",   // the earliest date the page will open (launch day)
    storageKey: "komorebi.sudoku.v1"
  };

  var S = root.KomorebiSudoku = root.KomorebiSudoku || {};

  /* ---------- Edition dates ---------- */
  function partsIn(date, tz, opts) {
    var out = {};
    new Intl.DateTimeFormat("en-GB", Object.assign({ timeZone: tz }, opts)).formatToParts(date)
      .forEach(function (p) { out[p.type] = p.value; });
    return out;
  }
  /** The edition date ("YYYY-MM-DD") in force at instant `now` in the release time zone. */
  S.editionDate = function (now, tz) {
    var p = partsIn(now || new Date(), tz || CONFIG.timeZone, { year: "numeric", month: "2-digit", day: "2-digit" });
    return p.year + "-" + p.month + "-" + p.day;
  };
  /** Milliseconds from `now` until the next edition starts. */
  S.msUntilNextEdition = function (now, tz) {
    tz = tz || CONFIG.timeZone;
    var p = partsIn(now, tz, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    var elapsed = ((+p.hour * 60 + +p.minute) * 60 + +p.second) * 1000 + now.getMilliseconds();
    var ms = 86400000 - elapsed;
    var today = S.editionDate(now, tz);
    while (S.editionDate(new Date(now.getTime() + ms), tz) === today) ms += 60000;
    return ms;
  };
  /** Calendar arithmetic on a date key, independent of any time zone. */
  S.addDays = function (key, n) {
    var d = new Date(key + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  S.isDateKey = function (s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || "")) return false;
    var d = new Date(s + "T00:00:00Z");
    return !isNaN(d) && d.toISOString().slice(0, 10) === s;
  };
  /** "2026-12-06" → "Sunday, 6 December 2026" */
  S.longDate = function (key) {
    return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" })
      .format(new Date(key + "T00:00:00Z")).replace(/^(\w+) /, "$1, ");
  };

  /* ---------- Seeded randomness (never Math.random) ---------- */
  function hash32(str) {                       // FNV-1a
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }
  function mulberry32(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) >>> 0;
      var t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rnd) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }
  S.hash32 = hash32;

  /* ---------- Board helpers ---------- */
  // the 27 units (rows, columns, boxes) and each cell's 20 peers
  var UNITS = [], PEERS = [];
  (function () {
    var r, c, i;
    for (r = 0; r < 9; r++) { var row = []; for (c = 0; c < 9; c++) row.push(r * 9 + c); UNITS.push(row); }
    for (c = 0; c < 9; c++) { var col = []; for (r = 0; r < 9; r++) col.push(r * 9 + c); UNITS.push(col); }
    for (var b = 0; b < 9; b++) {
      var box = [], r0 = Math.floor(b / 3) * 3, c0 = (b % 3) * 3;
      for (r = 0; r < 3; r++) for (c = 0; c < 3; c++) box.push((r0 + r) * 9 + c0 + c);
      UNITS.push(box);
    }
    for (i = 0; i < 81; i++) {
      var set = {};
      UNITS.forEach(function (u) { if (u.indexOf(i) >= 0) u.forEach(function (j) { if (j !== i) set[j] = true; }); });
      PEERS.push(Object.keys(set).map(Number));
    }
  })();
  S.UNITS = UNITS; S.PEERS = PEERS;

  function toArray(str) { return str.split("").map(Number); }
  function toString(arr) { return arr.join(""); }
  function bitCount(m) { var n = 0; while (m) { m &= m - 1; n++; } return n; }
  function candidates(g, i) {
    var used = 0;
    PEERS[i].forEach(function (j) { if (g[j]) used |= 1 << g[j]; });
    return 0x3FE & ~used;                       // bits 1..9
  }
  function firstDigit(m) { for (var d = 1; d <= 9; d++) if (m & (1 << d)) return d; return 0; }

  /** True if no digit repeats in any row, column or box. */
  S.isLegal = function (g) {
    return UNITS.every(function (u) {
      var seen = 0;
      return u.every(function (i) { var d = g[i]; if (!d) return true; if (seen & (1 << d)) return false; seen |= 1 << d; return true; });
    });
  };

  /**
   * Easy solver: naked singles and hidden singles only.
   * Returns the solved grid, or null if those techniques get stuck.
   */
  S.solveWithSingles = function (givens) {
    var g = givens.slice(), progress = true;
    while (progress) {
      progress = false;
      for (var i = 0; i < 81; i++) {
        if (g[i]) continue;
        var m = candidates(g, i);
        if (!m) return null;
        if (bitCount(m) === 1) { g[i] = firstDigit(m); progress = true; }
      }
      for (var u = 0; u < 27; u++) {
        for (var d = 1; d <= 9; d++) {
          var spot = -1, count = 0, placed = false;
          UNITS[u].forEach(function (k) {
            if (g[k] === d) placed = true;
            else if (!g[k] && (candidates(g, k) & (1 << d))) { count++; spot = k; }
          });
          if (!placed && count === 1) { g[spot] = d; progress = true; }
          if (!placed && count === 0) return null;
        }
      }
    }
    return g.indexOf(0) < 0 ? g : null;
  };

  /**
   * Counts solutions by backtracking, stopping at `limit` (default 2)
   * or after `nodeLimit` steps (returns -1 if it ran out of steps).
   */
  S.countSolutions = function (givens, limit, nodeLimit) {
    limit = limit || 2; nodeLimit = nodeLimit || 500000;
    var g = givens.slice(), found = 0, nodes = 0, first = null;
    function search() {
      if (++nodes > nodeLimit) return true;
      var best = -1, bestMask = 0, bestN = 10;
      for (var i = 0; i < 81; i++) {
        if (g[i]) continue;
        var m = candidates(g, i), n = bitCount(m);
        if (!n) return false;
        if (n < bestN) { best = i; bestMask = m; bestN = n; if (n === 1) break; }
      }
      if (best < 0) { found++; if (!first) first = g.slice(); return found >= limit; }
      for (var d = 1; d <= 9; d++) {
        if (!(bestMask & (1 << d))) continue;
        g[best] = d;
        if (search()) return true;
      }
      g[best] = 0;
      return false;
    }
    search();
    return { count: nodes > nodeLimit ? -1 : found, solution: first };
  };

  /** Full validation of a board. Returns { ok, reason, solution, difficulty, givenCount }. */
  S.validate = function (str) {
    if (typeof str !== "string" || !/^[0-9]{81}$/.test(str)) return { ok: false, reason: "not 81 digits" };
    var g = toArray(str);
    if (!S.isLegal(g)) return { ok: false, reason: "givens break a rule" };
    var res = S.countSolutions(g, 2);
    if (res.count !== 1) return { ok: false, reason: res.count < 0 ? "solver ran out of time" : res.count + " solutions" };
    var easy = S.solveWithSingles(g);
    return {
      ok: true,
      solution: toString(res.solution),
      difficulty: easy ? "Easy" : "Harder",
      givenCount: g.filter(Boolean).length
    };
  };

  /* ---------- Generators (versioned; never change a published one) ---------- */
  /**
   * v1: shuffle a valid pattern (digits, rows within bands, bands,
   * columns within stacks, stacks, optional transpose), then remove
   * givens in symmetric pairs while the board stays solvable with
   * singles alone. Singles-solvable implies exactly one solution.
   */
  function generateV1(dateKey) {
    var rnd = mulberry32(hash32("komorebi-sudoku:v1:" + dateKey));
    var digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rnd);
    function lines() {
      var out = [];
      shuffle([0, 1, 2], rnd).forEach(function (band) { shuffle([0, 1, 2], rnd).forEach(function (k) { out.push(band * 3 + k); }); });
      return out;
    }
    var rows = lines(), cols = lines(), flip = rnd() < 0.5;
    var sol = [];
    for (var r = 0; r < 9; r++) for (var c = 0; c < 9; c++) {
      var rr = rows[flip ? c : r], cc = cols[flip ? r : c];
      sol.push(digits[(3 * (rr % 3) + Math.floor(rr / 3) + cc) % 9]);
    }
    var g = sol.slice();
    var target = 34 + Math.floor(rnd() * 4);              // 34–37 givens
    var order = shuffle(Array.from({ length: 41 }, function (_, i) { return i; }), rnd);   // pairs (i, 80 − i)
    var count = 81;
    // bounded by steps, not the clock, so every device builds the same board:
    // at most 41 removal attempts, each one singles pass over the grid
    for (var k = 0; k < order.length && count > target; k++) {
      var a = order[k], b = 80 - a, sa = g[a], sb = g[b];
      g[a] = 0; g[b] = 0;
      if (S.solveWithSingles(g)) count -= a === b ? 1 : 2;
      else { g[a] = sa; g[b] = sb; }
    }
    return toString(g);
  }

  var GENERATORS = [
    { version: 1, from: "2026-12-01", generate: generateV1 }
  ];

  // boards fixed by date; they win over any generator
  var PINNED = {
    // "2026-12-06": "530070000600195000098000060800060003400803001700020006060000280000419005000080079"
  };

  // prevalidated Easy boards, used only if a generated board fails validation
  var FALLBACKS = [
    "530070000600195000098000060800060003400803001700020006060000280000419005000080079",
    "003020600900305001001806400008102900700000008006708200002609500800203009005010300"
  ];

  S.GENERATORS = GENERATORS; S.PINNED = PINNED; S.FALLBACKS = FALLBACKS;

  function generatorFor(dateKey) {
    var pick = null;
    GENERATORS.forEach(function (gen) { if (gen.from <= dateKey) pick = gen; });
    return pick || GENERATORS[0];
  }

  var cache = {};
  /**
   * The puzzle for an edition date:
   * { id, date, givens, solution, difficulty, source: "pinned"|"generated"|"fallback", version }
   */
  S.puzzleFor = function (dateKey) {
    if (cache[dateKey]) return cache[dateKey];
    var out = null, check;
    if (PINNED[dateKey]) {
      check = S.validate(PINNED[dateKey]);
      if (check.ok) out = { givens: PINNED[dateKey], source: "pinned", version: "pin" };
    }
    if (!out) {
      var gen = generatorFor(dateKey), str = null;
      try { str = gen.generate(dateKey); } catch (e) { str = null; }
      check = str ? S.validate(str) : { ok: false };
      if (check.ok && check.difficulty === "Easy") out = { givens: str, source: "generated", version: "v" + gen.version };
    }
    if (!out) {
      var fb = FALLBACKS[hash32(dateKey) % FALLBACKS.length];
      check = S.validate(fb);
      out = { givens: fb, source: "fallback", version: "fallback" };
    }
    out.id = out.version + ":" + dateKey;
    out.date = dateKey;
    out.solution = check.solution;
    out.difficulty = check.difficulty;
    cache[dateKey] = out;
    return out;
  };
})(typeof window !== "undefined" ? window : globalThis);
