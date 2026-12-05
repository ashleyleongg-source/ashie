/*
 * Komorebi — The Daily Edit: draft, check, publish and build
 * ------------------------------------------------------------------
 * Run from the project folder, on a Mac:
 *
 *   osascript -l JavaScript tools/daily-edit/edition.js check
 *   osascript -l JavaScript tools/daily-edit/edition.js new 2026-12-07
 *   osascript -l JavaScript tools/daily-edit/edition.js publish 2026-12-07
 *   osascript -l JavaScript tools/daily-edit/edition.js build
 *
 * or with Node (GitHub Actions uses this): node tools/daily-edit/edition.js <command>
 *
 *   check          checks every published edition and the samples, says which
 *                  drafts are ready, and fails if js/daily-edit/editions.js is
 *                  out of date. Last line: "OK" or the number of problems.
 *   new [date]     starts content/daily-edit/drafts/<date>.json (today in
 *                  Singapore by default). Does nothing if that date already has
 *                  a draft or a published edition.
 *   draft [date]   like new, and (Node only) adds candidate headlines from the
 *                  feeds switched on in content/daily-edit/sources.json.
 *   publish <date> publishes a draft whose status is "reviewed": checks it,
 *                  moves it to content/daily-edit/published/ and rebuilds.
 *                  A date that is already published is refused.
 *   publish-ready  publishes every draft marked "reviewed" (used by Actions).
 *   build          rewrites js/daily-edit/editions.js from the published
 *                  editions and the samples.
 */
var isNode = typeof require === "function" && typeof process !== "undefined" && !!(process.versions && process.versions.node);
var G = typeof globalThis !== "undefined" ? globalThis : this;
G.window = G;

var IO = isNode ? (function () {
  var fs = require("fs"), path = require("path");
  return {
    read: function (p) { return fs.readFileSync(p, "utf8"); },
    write: function (p, s) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); },
    exists: function (p) { return fs.existsSync(p); },
    list: function (d) { return fs.existsSync(d) ? fs.readdirSync(d).sort() : []; },
    remove: function (p) { fs.unlinkSync(p); }
  };
})() : (function () {
  ObjC.import("Foundation");
  var fm = $.NSFileManager.defaultManager;
  return {
    read: function (p) {
      var s = $.NSString.stringWithContentsOfFileEncodingError(p, $.NSUTF8StringEncoding, null);
      if (!s || s.isNil()) throw new Error("Can't read " + p + " (run this from the project folder).");
      return ObjC.unwrap(s);
    },
    write: function (p, s) {
      var dir = p.replace(/\/[^\/]*$/, "");
      fm.createDirectoryAtPathWithIntermediateDirectoriesAttributesError(dir, true, $(), null);
      if (!$(s).writeToFileAtomicallyEncodingError(p, true, $.NSUTF8StringEncoding, null)) throw new Error("Can't write " + p);
    },
    exists: function (p) { return fm.fileExistsAtPath(p); },
    list: function (d) {
      var a = fm.contentsOfDirectoryAtPathError(d, null);
      return a && !a.isNil() ? ObjC.deepUnwrap(a).sort() : [];
    },
    remove: function (p) { fm.removeItemAtPathError(p, null); }
  };
})();

(0, eval)(IO.read("js/daily-edit/model.js"));
var DE = G.KomorebiDailyEdit;
var DIR = "content/daily-edit/", OUT = "js/daily-edit/editions.js";

function readJSON(p) {
  try { return JSON.parse(IO.read(p)); } catch (e) { throw new Error(p + ": " + e.message); }
}
function jsonFiles(dir) { return IO.list(DIR + dir).filter(function (f) { return /^[^._].*\.json$/.test(f); }); }
function loadPublished() {
  return jsonFiles("published").map(function (f) {
    var ed = readJSON(DIR + "published/" + f);
    if (f !== ed.date + ".json") throw new Error("published/" + f + ": the file name must be the edition date, " + ed.date + ".json.");
    return ed;
  }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
}
function loadSamples() { return jsonFiles("samples").map(function (f) { return readJSON(DIR + "samples/" + f); }); }

function render(list) {
  return "/*\n * Komorebi — The Daily Edit editions (generated; don't edit by hand)\n" +
    " * Built from content/daily-edit/published/ and content/daily-edit/samples/ by\n" +
    " *   osascript -l JavaScript tools/daily-edit/edition.js build\n" +
    " * Newest first. See README.md, \"The Daily Edit\".\n */\n" +
    "window.DAILY_EDIT_EDITIONS = " + JSON.stringify(list, null, 1) + ";\n";
}
function buildText() { return render(loadPublished().concat(loadSamples())); }

function skeleton(date, candidates) {
  function story(lead) {
    var s = { slug: "", headline: "", sources: [], review: { facts: false, photo: false } };
    if (lead) {
      s.standfirst = "";
      s.sections = [
        { heading: "What happened", paragraphs: [""] },
        { heading: "Why it matters", paragraphs: [""] },
        { heading: "What to watch next", paragraphs: [""] }
      ];
      s.photo = null;
    } else s.body = [""];
    return s;
  }
  var sec = function () { return { lead: story(true), briefs: [story(false), story(false)] }; };
  return {
    id: "daily-edit-" + date, date: date, publishedAt: "", status: "draft",
    notes: "Fill in the stories, check every fact against the sources and record each photo's permission. Set review.facts and review.photo to true for each story, then set status to \"reviewed\". Remove a section you aren't publishing today. Candidates are leads to check, not facts.",
    candidates: candidates || [],
    sections: { singapore: sec(), global: sec() }
  };
}

function start(date, candidates) {
  date = date || DE.editionDate(new Date());
  if (!DE.isDateKey(date)) throw new Error("Give a date as YYYY-MM-DD.");
  var draft = DIR + "drafts/" + date + ".json", pub = DIR + "published/" + date + ".json";
  if (IO.exists(pub)) return { date: date, created: false, text: date + " is already published; nothing to do." };
  if (IO.exists(draft)) return { date: date, created: false, text: "A draft for " + date + " already exists; nothing to do." };
  IO.write(draft, JSON.stringify(skeleton(date, candidates), null, 2) + "\n");
  return { date: date, created: true, text: "Started " + draft + (candidates ? " with " + candidates.length + " candidate(s)." : ".") };
}

function publish(date, now) {
  var draftPath = DIR + "drafts/" + date + ".json", pubPath = DIR + "published/" + date + ".json";
  if (!IO.exists(draftPath)) throw new Error("No draft for " + date + " (" + draftPath + ").");
  if (IO.exists(pubPath)) throw new Error(date + " is already published. To correct it, edit " + pubPath + ", add a corrections note to the story and run build.");
  var ed = readJSON(draftPath);
  if (ed.status !== "reviewed") throw new Error(date + ": status is \"" + ed.status + "\". Set it to \"reviewed\" once every story is checked.");
  delete ed.notes; delete ed.candidates;
  ed.status = "published";
  if (!ed.publishedAt) ed.publishedAt = isoSingapore(now || new Date());
  var v = DE.validateEdition(ed);
  if (!v.ok) throw new Error("Not published. Fix these in " + draftPath + ":\n  ✗ " + v.problems.join("\n  ✗ "));
  IO.write(pubPath, JSON.stringify(ed, null, 2) + "\n");
  IO.remove(draftPath);
  IO.write(OUT, buildText());
  return "Published " + date + " and rebuilt " + OUT + ".";
}
function isoSingapore(d) { // 2026-12-06T07:30:00+08:00
  var t = new Date(d.getTime() + 8 * 3600e3).toISOString().slice(0, 19);
  return t + "+08:00";
}

function check() {
  var lines = [], problems = [];
  var pub = loadPublished(), samples = loadSamples(), list = pub.concat(samples);
  var v = DE.validatePack(list);
  problems = problems.concat(v.problems);
  var today = DE.editionDate(new Date());
  lines.push(pub.length + " published edition(s)" + (pub.length ? ", " + pub[pub.length - 1].date + " to " + pub[0].date : "") + "; " + samples.length + " sample(s).");
  lines.push("Today in Singapore is " + today + ": " + (DE.byDate(list, today) ? "published." : "not published yet (the pages show the latest edition with its real date)."));
  jsonFiles("drafts").forEach(function (f) {
    var d = readJSON(DIR + "drafts/" + f), copy = JSON.parse(JSON.stringify(d));
    copy.status = "published"; copy.publishedAt = copy.publishedAt || (d.date + "T07:30:00+08:00");
    var dv = DE.validateEdition(copy);
    lines.push("Draft " + d.date + ": " + d.status + (dv.ok ? ", ready to publish." : ", " + dv.problems.length + " thing(s) to finish before publishing."));
  });
  if (!IO.exists(OUT) || IO.read(OUT) !== render(list)) problems.push(OUT + " is out of date. Run: osascript -l JavaScript tools/daily-edit/edition.js build");
  problems.forEach(function (p) { lines.push("  ✗ " + p); });
  lines.push(problems.length ? problems.length + " problem(s)." : "OK");
  return { ok: !problems.length, text: lines.join("\n") };
}

/* ---------- Candidate headlines (Node only) ---------- */
function candidates(cb) {
  var cfg = readJSON(DIR + "sources.json"), found = [], on = (cfg.sources || []).filter(function (s) { return s.enabled && s.feed; });
  if (!on.length) return Promise.resolve([]);
  return Promise.all(on.map(function (s) {
    var headers = { "User-Agent": "komorebi-daily-edit-draft" };
    if (s.auth && s.auth.secret && process.env[s.auth.secret]) headers[s.auth.header || "Authorization"] = (s.auth.prefix || "") + process.env[s.auth.secret];
    return fetch(s.feed, { headers: headers }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (xml) {
      var items = xml.split(/<item[\s>]/).slice(1, 1 + (s.max || 8));
      items.forEach(function (it) {
        var pick = function (tag) { var m = it.match(new RegExp("<" + tag + "[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</" + tag + ">")); return m ? m[1].replace(/<[^>]+>/g, "").trim() : ""; };
        found.push({ section: s.section, source: s.name, title: pick("title"), url: pick("link"), published: pick("pubDate") });
      });
    }).catch(function () { found.push({ section: s.section, source: s.name, error: "feed could not be read" }); });
  })).then(function () { return found; });
}

function main(args) {
  var cmd = args[0], arg = args[1];
  if (cmd === "check") { var c = check(); if (!c.ok) throw new Error(c.text); return c.text; }
  if (cmd === "build") { IO.write(OUT, buildText()); return "Rebuilt " + OUT + "."; }
  if (cmd === "new") return start(arg).text;
  if (cmd === "publish") { if (!arg) throw new Error("Give the date to publish, e.g. publish 2026-12-07."); return publish(arg); }
  if (cmd === "publish-ready") {
    var done = jsonFiles("drafts").map(function (f) { return readJSON(DIR + "drafts/" + f); })
      .filter(function (d) { return d.status === "reviewed"; }).map(function (d) { return publish(d.date); });
    return done.length ? done.join("\n") : "No reviewed drafts to publish.";
  }
  throw new Error("Commands: check, new [date], draft [date], publish <date>, publish-ready, build.");
}

if (isNode) {
  var args = process.argv.slice(2);
  var job = args[0] === "draft"
    ? candidates().then(function (list) {
        var r = start(args[1], list);
        if (process.env.GITHUB_OUTPUT) require("fs").appendFileSync(process.env.GITHUB_OUTPUT, "date=" + r.date + "\ncreated=" + r.created + "\n");
        return r.text;
      })
    : Promise.resolve().then(function () { return main(args); });
  job.then(function (t) { console.log(t); }, function (e) { console.error(e.message); process.exitCode = 1; });
}
// osascript calls run() with the command-line arguments
function run(argv) { return argv[0] === "draft" ? start(argv[1]).text + " (Candidate feeds are read in GitHub Actions only.)" : main(argv); }
