/*
 * Komorebi Daily Case — engine (no DOM)
 * ------------------------------------------------------------------
 * Edition dates, the case registry, the solver and the case validator.
 * Shared by the game page (mystery.html) and the test page
 * (tests/mystery-tests.html).
 *
 * Clue rules (each clue has display `text` and a structured `rule`):
 *   { type: "same",       a: id, b: id }   a and b belong to the same person
 *   { type: "different",  a: id, b: id }   a and b belong to different people
 *   { type: "either",     a: id, options: [id, id] }  a goes with one of these
 *   { type: "culprit",    item: id }       the culprit's set includes item
 *   { type: "notCulprit", item: id }       the culprit's set excludes item
 * Ids refer to items in the case's people, places and motives. The solver
 * works for any number of items per category (3, 4, 5 …).
 */
(function (root) {
  "use strict";
  var M = root.KomorebiMystery = root.KomorebiMystery || {};
  var CATS = M.CATEGORIES = ["people", "places", "motives"];

  /* ---------- Edition dates ---------- */
  function partsIn(date, tz, opts) {
    var out = {};
    new Intl.DateTimeFormat("en-GB", Object.assign({ timeZone: tz }, opts)).formatToParts(date)
      .forEach(function (p) { out[p.type] = p.value; });
    return out;
  }
  /** The edition date ("YYYY-MM-DD") in force at instant `now` in time zone `tz`. */
  M.editionDate = function (now, tz) {
    var p = partsIn(now, tz, { year: "numeric", month: "2-digit", day: "2-digit" });
    return p.year + "-" + p.month + "-" + p.day;
  };
  /** Milliseconds from `now` until the next edition starts (next midnight in `tz`). */
  M.msUntilNextEdition = function (now, tz) {
    var p = partsIn(now, tz, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    var elapsed = ((+p.hour * 60 + +p.minute) * 60 + +p.second) * 1000 + now.getMilliseconds();
    var ms = 86400000 - elapsed;
    // guard against daylight-saving days: step until the date really changes
    var today = M.editionDate(now, tz);
    while (M.editionDate(new Date(now.getTime() + ms), tz) === today) ms += 60000;
    return ms;
  };
  /** "2026-12-04" → "Friday 4 December 2026" */
  M.longDate = function (iso) {
    return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" })
      .format(new Date(iso + "T00:00:00Z"));
  };
  M.shortDate = function (iso) {
    return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })
      .format(new Date(iso + "T00:00:00Z"));
  };

  /* ---------- Case registry (filled by js/mystery/cases/*.js) ---------- */
  M.cases = M.cases || [];
  M.addCase = function (c) {
    // a case file loaded twice replaces itself rather than appearing twice
    M.cases = M.cases.filter(function (o) { return o.id !== c.id; });
    M.cases.push(c);
  };

  /* ---------- Solver ---------- */
  function permutations(n) {
    var out = [];
    (function rec(arr, used) {
      if (arr.length === n) { out.push(arr.slice()); return; }
      for (var i = 0; i < n; i++) if (!used[i]) { used[i] = true; arr.push(i); rec(arr, used); arr.pop(); used[i] = false; }
    })([], []);
    return out;
  }
  /** Map item id → { cat, index } */
  M.index = function (c) {
    var idx = {};
    CATS.forEach(function (cat) {
      c.categories[cat].items.forEach(function (it, i) { idx[it.id] = { cat: cat, index: i, item: it }; });
    });
    return idx;
  };
  /**
   * Every complete answer consistent with the clues. Each solution is
   * { group: { itemId: personIndex }, culprit: personIndex }.
   */
  M.solveAll = function (c) {
    var idx = M.index(c);
    var n = c.categories.people.items.length;
    var perms = permutations(n);
    var sols = [];
    perms.forEach(function (pl) {          // person i is at place pl[i]
      perms.forEach(function (mo) {        // person i has motive mo[i]
        var group = {};
        c.categories.people.items.forEach(function (it, i) { group[it.id] = i; });
        c.categories.places.items.forEach(function (it, j) { group[it.id] = pl.indexOf(j); });
        c.categories.motives.items.forEach(function (it, j) { group[it.id] = mo.indexOf(j); });
        for (var k = 0; k < n; k++) {
          var ok = c.clues.every(function (cl) { return M.check(cl.rule, group, k); });
          if (ok) sols.push({ group: group, culprit: k });
        }
      });
    });
    return sols;
  };
  M.check = function (r, g, culprit) {
    switch (r.type) {
      case "same": return g[r.a] === g[r.b];
      case "different": return g[r.a] !== g[r.b];
      case "either": return r.options.some(function (o) { return g[r.a] === g[o]; });
      case "culprit": return g[r.item] === culprit;
      case "notCulprit": return g[r.item] !== culprit;
      default: throw new Error("Unknown clue type: " + r.type);
    }
  };
  M.ruleItems = function (r) {
    if (r.type === "culprit" || r.type === "notCulprit") return [r.item];
    if (r.type === "either") return [r.a].concat(r.options);
    return [r.a, r.b];
  };

  /** The case's unique solution (or null), cached on the case object. */
  M.solution = function (c) {
    if (c._solution !== undefined) return c._solution;
    var sols = M.solveAll(c);
    c._solution = sols.length === 1 ? sols[0] : null;
    return c._solution;
  };

  /* ---------- Validator ---------- */
  M.validate = function (c) {
    var errors = [];
    function need(cond, msg) { if (!cond) errors.push(msg); }
    need(typeof c.id === "string" && /^[a-z0-9-]+$/.test(c.id), "id must be lowercase letters, digits and hyphens");
    need(c.practice || /^\d{4}-\d{2}-\d{2}$/.test(c.edition || ""), "edition must be YYYY-MM-DD (or set practice: true)");
    ["title", "difficulty", "intro", "resolution"].forEach(function (f) { need(typeof c[f] === "string" && c[f].trim(), "missing " + f); });
    need(c.categories && CATS.every(function (k) { return c.categories[k] && Array.isArray(c.categories[k].items); }), "categories must include people, places and motives");
    if (errors.length) return errors;
    var n = c.categories.people.items.length;
    need(n >= 3 && n <= 6, "use 3–6 items per category");
    CATS.forEach(function (k) { need(c.categories[k].items.length === n, k + " must have " + n + " items, like people"); });
    var seen = {};
    CATS.forEach(function (k) {
      c.categories[k].items.forEach(function (it) {
        need(it.id && it.name, k + ": every item needs an id and a name");
        need(!seen[it.id], "duplicate item id: " + it.id); seen[it.id] = true;
      });
    });
    var idx = M.index(c);
    need(Array.isArray(c.clues) && c.clues.length, "add at least one clue");
    (c.clues || []).forEach(function (cl, i) {
      need(cl.text && cl.rule, "clue " + (i + 1) + " needs text and a rule");
      if (!cl.rule) return;
      M.ruleItems(cl.rule).forEach(function (id) { need(idx[id], "clue " + (i + 1) + " refers to unknown item " + id); });
      if ((cl.rule.type === "same" || cl.rule.type === "different") && idx[cl.rule.a] && idx[cl.rule.b])
        need(idx[cl.rule.a].cat !== idx[cl.rule.b].cat, "clue " + (i + 1) + " compares two items from the same category");
    });
    var a = c.answer || {};
    need(idx[a.who] && idx[a.who].cat === "people", "answer.who must be a person id");
    need(idx[a.where] && idx[a.where].cat === "places", "answer.where must be a place id");
    need(idx[a.why] && idx[a.why].cat === "motives", "answer.why must be a motive id");
    if (errors.length) return errors;
    var sols = M.solveAll(c);
    need(sols.length === 1, "the clues allow " + sols.length + " solutions (need exactly 1)");
    if (sols.length === 1) {
      var s = sols[0];
      need(s.group[a.who] === s.culprit && s.group[a.where] === s.culprit && s.group[a.why] === s.culprit,
        "answer does not match the solution the clues lead to");
    }
    return errors;
  };
})(window);
