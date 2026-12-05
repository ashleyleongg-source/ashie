/*
 * Komorebi Strands — check every edition
 * ------------------------------------------------------------------
 * Run it from the project folder:
 *
 *   macOS:   osascript -l JavaScript tools/check-strands.js
 *   Node:    node tools/check-strands.js
 *
 * It checks each edition in js/strands/editions.js with the same rules the
 * page uses (js/strands/puzzle.js): a 6 × 8 grid of A–Z, unique dates in
 * order, squares on the board, neighbouring steps, each path spelling its
 * word, exactly one featured path touching two opposite edges, all 48
 * squares used exactly once, no crossing diagonals, and no word that can be
 * traced over any other squares. It also says how many days are left in the
 * schedule. The last line is "OK" or the number of problems.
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
  (0, eval)(read("js/strands/puzzle.js"));
  (0, eval)(read("js/strands/editions.js"));
  var S = g.KomorebiStrands, list = g.STRANDS_EDITIONS, v = S.validatePack(list), lines = [];
  var today = S.editionDate(new Date()), ahead = list.filter(function (e) { return e.date >= today; }).length;
  lines.push(list.length + " editions, " + v.first + " to " + v.last + ".");
  lines.push("Today in Singapore is " + today + ": " + (S.editionFor(list, today) ? "scheduled" : "NOT scheduled") + ", " + ahead + " edition(s) from today on.");
  if (ahead < 7) lines.push("Warning: fewer than 7 days left. Add editions to tools/strands-source.js and rebuild.");
  v.problems.forEach(function (p) { lines.push("  ✗ " + p); });
  lines.push(v.ok ? "OK" : v.problems.length + " problem(s).");
  var text = lines.join("\n");
  if (isNode) { console.log(text); if (!v.ok) process.exitCode = 1; }
  else { g.__out = text; if (!v.ok) g.__fail = true; }
})();
typeof __out !== "undefined" ? (typeof __fail !== "undefined" ? (function () { throw new Error(__out); })() : __out) : "";
