/*
 * Komorebi Strands — settings, edition dates and checks
 * ------------------------------------------------------------------
 * No drawing here. The page (js/strands/app.js), the check page
 * (tests/strands-tests.html) and the command-line check
 * (tools/check-strands.js) all use these functions.
 *
 * An edition (js/strands/editions.js) looks like this:
 *
 *   { id: "strands-2026-12-05", date: "2026-12-05",
 *     title: "Along the Pond", clue: "Life at the water’s edge",
 *     grid: ["LILYQF", …],                    // 8 rows of 6 letters
 *     paths: [{ id: "p1", word: "WATERSIDE", featured: true,
 *               cells: [[0, 2], [1, 2], …] },  // [row, column] in reading order, from 0
 *             { id: "p3", word: "REEDS", featured: false, cells: …,
 *               alt: [[…]] },                   // the same squares in another order (two E's swapped)
 *             { id: "p2", word: "LILY", featured: false, cells: … }, …] }
 */
(function (root) {
  "use strict";

  var CONFIG = root.STRANDS_CONFIG = root.STRANDS_CONFIG || {
    timeZone: "Asia/Singapore",        // a new edition at midnight here, wherever the player is
    storageKey: "komorebi.strands.v1", // separate from the other games
    rows: 8, cols: 6
  };

  /* ---------- Dates (YYYY-MM-DD in Singapore) ---------- */
  function editionDate(now) {
    var parts = new Intl.DateTimeFormat("en-CA", { timeZone: CONFIG.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now || new Date());
    var get = function (t) { return parts.filter(function (p) { return p.type === t; })[0].value; };
    return get("year") + "-" + get("month") + "-" + get("day");
  }
  function isDateKey(s) { return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z")); }
  function addDays(date, n) {
    var d = new Date(date + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  // time until the next midnight in Singapore
  function msUntilNextEdition(now) {
    now = now || new Date();
    var today = editionDate(now), lo = now.getTime(), hi = lo + 26 * 3600e3;
    while (hi - lo > 1) { var mid = Math.floor((lo + hi) / 2); if (editionDate(new Date(mid)) === today) lo = mid; else hi = mid; }
    return hi - now.getTime();
  }
  function longDate(date) {
    return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(date + "T00:00:00Z"));
  }

  /* ---------- Board geometry ---------- */
  function isNeighbour(a, b) {
    var dr = Math.abs(a[0] - b[0]), dc = Math.abs(a[1] - b[1]);
    return (dr || dc) && dr <= 1 && dc <= 1;
  }
  function key(cell) { return cell[0] + "," + cell[1]; }
  function cellSet(cells) { return cells.map(key).sort().join(" "); }
  // does a traced route answer this path? Its own route, or a listed alt route over the same squares
  function matches(path, cells) {
    var k = cells.map(key).join(" ");
    if (k === path.cells.map(key).join(" ")) return true;
    return (path.alt || []).some(function (a) { return a.map(key).join(" ") === k; });
  }
  function spell(grid, cells) { return cells.map(function (c) { return grid[c[0]][c[1]]; }).join(""); }

  // every route through neighbouring letters (no square twice) that spells the word, up to `limit`
  function routes(grid, word, limit) {
    var rows = grid.length, cols = grid[0].length, out = [], used = {};
    limit = limit || 50;
    function walk(r, c, i, path) {
      if (out.length >= limit) return;
      if (grid[r][c] !== word[i]) return;
      path.push([r, c]); used[r + "," + c] = true;
      if (i === word.length - 1) out.push(path.slice());
      else {
        for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
          var nr = r + dr, nc = c + dc;
          if ((dr || dc) && nr >= 0 && nr < rows && nc >= 0 && nc < cols && !used[nr + "," + nc]) walk(nr, nc, i + 1, path);
        }
      }
      path.pop(); delete used[r + "," + c];
    }
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) walk(r, c, 0, []);
    return out;
  }

  // diagonal steps that cross each other (an X between four squares)
  function crossings(paths) {
    var diag = {}, out = [];
    paths.forEach(function (p) {
      for (var i = 1; i < p.cells.length; i++) {
        var a = p.cells[i - 1], b = p.cells[i];
        if (a[0] !== b[0] && a[1] !== b[1]) {
          var other = [[a[0], b[1]], [b[0], a[1]]].map(key).sort().join("|");
          if (diag[other]) out.push(p.word + " crosses " + diag[other]);
          diag[[a, b].map(key).sort().join("|")] = p.word;
        }
      }
    });
    return out;
  }

  /* ---------- Checking an edition ---------- */
  // { ok, problems, warnings }
  function validateEdition(ed) {
    var problems = [], R = CONFIG.rows, C = CONFIG.cols;
    if (!ed || typeof ed !== "object") return { ok: false, problems: ["Not an edition."] };
    var name = ed.date || ed.id || "?";
    function bad(msg) { problems.push(name + ": " + msg); }
    if (!isDateKey(ed.date)) bad("the date isn't YYYY-MM-DD.");
    if (ed.id !== "strands-" + ed.date) bad("the id should be strands-" + ed.date + ".");
    if (!ed.title || !ed.clue) bad("a title and clue are needed.");
    var grid = ed.grid;
    if (!Array.isArray(grid) || grid.length !== R || !grid.every(function (row) { return typeof row === "string" && row.length === C && /^[A-Z]+$/.test(row); })) {
      bad("the grid must be " + R + " rows of " + C + " letters A–Z.");
      return { ok: false, problems: problems };
    }
    if (!Array.isArray(ed.paths) || !ed.paths.length) { bad("no paths."); return { ok: false, problems: problems }; }

    var covered = {}, ids = {}, words = {}, featured = 0;
    ed.paths.forEach(function (p) {
      var w = p && p.word;
      if (!w || !/^[A-Z]{3,}$/.test(w)) { bad("a path's word isn't A–Z letters."); return; }
      if (!p.id || ids[p.id]) bad(w + " needs its own path id."); ids[p.id] = true;
      if (words[w]) bad(w + " is listed twice."); words[w] = true;
      if (p.featured) featured++;
      var cells = p.cells;
      if (!Array.isArray(cells) || cells.length !== w.length) { bad(w + " needs one square per letter."); return; }
      var inBounds = cells.every(function (c) { return Array.isArray(c) && c[0] === (c[0] | 0) && c[1] === (c[1] | 0) && c[0] >= 0 && c[0] < R && c[1] >= 0 && c[1] < C; });
      if (!inBounds) { bad(w + " has a square off the board."); return; }
      for (var i = 1; i < cells.length; i++) if (!isNeighbour(cells[i - 1], cells[i])) bad(w + ": letters " + i + " and " + (i + 1) + " aren't neighbours.");
      var seen = {};
      cells.forEach(function (c) {
        if (seen[key(c)]) bad(w + " uses square " + key(c) + " twice.");
        seen[key(c)] = true;
        if (covered[key(c)]) bad(w + " and " + covered[key(c)] + " share square " + key(c) + ".");
        covered[key(c)] = w;
      });
      if (spell(grid, cells) !== w) bad(w + "'s squares spell " + spell(grid, cells) + ".");
      if (p.featured) {
        var rows = cells.map(function (c) { return c[0]; }), cols = cells.map(function (c) { return c[1]; });
        var topBottom = rows.indexOf(0) !== -1 && rows.indexOf(R - 1) !== -1;
        var leftRight = cols.indexOf(0) !== -1 && cols.indexOf(C - 1) !== -1;
        if (!topBottom && !leftRight) bad("the featured path " + w + " must touch two opposite edges.");
      }
      // Another route that spells the word would be a second answer. A route over the same
      // squares in a different order (two E's in REEDS swapped) is fine, but it must be listed
      // in the path's `alt` routes so the page accepts it. A route over other squares is not allowed.
      var mine = cellSet(cells), alts = (p.alt || []).map(function (a) { return a.map(key).join(" "); });
      (p.alt || []).forEach(function (a) {
        if (!Array.isArray(a) || cellSet(a) !== mine || spell(grid, a) !== w) bad(w + " has an alt route that isn't its own squares in another order.");
      });
      routes(grid, w, 40).forEach(function (r) {
        var k = r.map(key).join(" ");
        if (cellSet(r) !== mine) bad(w + " can also be traced over other squares (" + k + ").");
        else if (k !== cells.map(key).join(" ") && alts.indexOf(k) === -1) bad(w + " has an unlisted route over its own squares (" + k + ").");
      });
    });
    if (featured !== 1) bad("there must be exactly one featured path (found " + featured + ").");
    var count = Object.keys(covered).length;
    if (count !== R * C) bad("the paths cover " + count + " of " + R * C + " squares.");
    crossings(ed.paths).forEach(function (m) { bad(m + " diagonally."); });
    return { ok: !problems.length, problems: problems };
  }

  // the whole pack: each edition, plus unique dates and ids in date order
  function validatePack(list) {
    var problems = [], dates = {};
    if (!Array.isArray(list) || !list.length) return { ok: false, problems: ["No editions."], count: 0 };
    list.forEach(function (ed, i) {
      var v = validateEdition(ed);
      problems = problems.concat(v.problems);
      if (ed && dates[ed.date]) problems.push(ed.date + ": two editions share this date.");
      if (ed) dates[ed.date] = true;
      if (i && ed && list[i - 1] && list[i - 1].date >= ed.date) problems.push(ed.date + ": editions should be in date order.");
    });
    return { ok: !problems.length, problems: problems, count: list.length, first: list[0].date, last: list[list.length - 1].date };
  }

  /* ---------- Finding an edition ---------- */
  function editionFor(list, date) {
    for (var i = 0; i < list.length; i++) if (list[i].date === date) return list[i];
    return null;
  }
  // the newest edition on or before the date (or the first one, if none is that early)
  function latestOnOrBefore(list, date) {
    var best = null;
    list.forEach(function (ed) { if (ed.date <= date && (!best || ed.date > best.date)) best = ed; });
    return best || list[0] || null;
  }

  root.KomorebiStrands = {
    CONFIG: CONFIG,
    editionDate: editionDate, isDateKey: isDateKey, addDays: addDays, msUntilNextEdition: msUntilNextEdition, longDate: longDate,
    isNeighbour: isNeighbour, key: key, cellSet: cellSet, matches: matches, spell: spell, routes: routes, crossings: crossings,
    validateEdition: validateEdition, validatePack: validatePack,
    editionFor: editionFor, latestOnOrBefore: latestOnOrBefore
  };
})(typeof window !== "undefined" ? window : this);
