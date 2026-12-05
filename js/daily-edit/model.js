/*
 * Komorebi — The Daily Edit: shared rules
 * ------------------------------------------------------------------
 * Used by the pages (daily-edit/*.html), the dashboard preview and
 * tools/daily-edit/edition.js, so the browser and the publishing checks
 * agree on dates, required fields and how the archive is filtered.
 *
 * An edition is one day's paper. It has a stable id ("daily-edit-" + date),
 * an Asia/Singapore date, a publication time and up to two sections,
 * "singapore" and "global". Each section has a lead story and two briefs.
 * See README.md, "The Daily Edit", for every field.
 */
(function (g) {
  var CONFIG = {
    timeZone: "Asia/Singapore",
    sections: ["singapore", "global"],
    names: { singapore: "Singapore", global: "Global" },
    titles: { singapore: "Singapore News & Politics", global: "Global News & Politics" },
    leadWords: [180, 300],
    briefWords: [60, 100],
    briefs: 2,
    photoDir: "assets/img/daily-edit/photos/"
  };

  /* ---------- Dates (always Singapore time) ---------- */
  function editionDate(now) {
    var parts = new Intl.DateTimeFormat("en-CA", { timeZone: CONFIG.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now || new Date());
    var p = {}; parts.forEach(function (x) { p[x.type] = x.value; });
    return p.year + "-" + p.month + "-" + p.day;
  }
  function isDateKey(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var d = new Date(s + "T00:00:00Z");
    return !isNaN(d) && d.toISOString().slice(0, 10) === s;
  }
  function longDate(key) {
    return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(key + "T00:00:00Z"));
  }
  function shortDate(key) {
    return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(new Date(key + "T00:00:00Z"));
  }
  function monthLabel(month) { // "2026-12" -> "December 2026"
    return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(month + "-01T00:00:00Z"));
  }
  function monthShort(key) {
    return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "short" }).format(new Date(key + "T00:00:00Z")).toUpperCase();
  }

  /* ---------- Text ---------- */
  function words(text) { var m = String(text || "").match(/[\p{L}\p{N}][\p{L}\p{N}’'.,%$°\-]*/gu); return m ? m.length : 0; }
  function storyParagraphs(st) {
    if (!st) return [];
    if (st.sections) return st.sections.reduce(function (a, s) { return a.concat(s.paragraphs || []); }, []);
    return st.body || [];
  }
  function storyText(st) {
    if (!st) return "";
    return [st.headline, st.standfirst || ""].concat(storyParagraphs(st)).concat((st.sections || []).map(function (s) { return s.heading; })).join(" ");
  }
  function fold(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2019']/g, "'"); }
  // words match from their start ("un" finds UN and UNHCR, not "fund")
  function haystack(s) { return " " + fold(s).replace(/[^a-z0-9$%'.]+/g, " ") + " "; }
  function hasAll(hay, terms) { return terms.every(function (t) { return hay.indexOf(" " + t) >= 0; }); }

  /* ---------- Checks ---------- */
  var isHttps = function (u) { return typeof u === "string" && /^https:\/\/[^\s]+$/.test(u); };
  function checkStory(st, where, lead, ed, out, slugs) {
    var sample = !!ed.sample;
    if (!st || typeof st !== "object") { out.push(where + ": missing."); return; }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(st.slug || "")) out.push(where + ": slug must be lower-case words joined by hyphens.");
    else if (slugs[st.slug]) out.push(where + ": slug \"" + st.slug + "\" is used twice in this edition.");
    else slugs[st.slug] = true;
    if (!st.headline || !String(st.headline).trim()) out.push(where + ": headline is empty.");
    var n;
    if (lead) {
      if (!st.standfirst) out.push(where + ": standfirst (the one-line summary for the dashboard) is empty.");
      if (!Array.isArray(st.sections) || !st.sections.length) out.push(where + ": needs sections, e.g. What happened, Why it matters, What to watch next.");
      else st.sections.forEach(function (s, i) {
        if (!s.heading) out.push(where + ": section " + (i + 1) + " has no heading.");
        if (!Array.isArray(s.paragraphs) || !s.paragraphs.length || s.paragraphs.some(function (p) { return !String(p).trim(); })) out.push(where + ": section \"" + (s.heading || i + 1) + "\" has an empty paragraph.");
      });
      n = storyParagraphs(st).reduce(function (a, p) { return a + words(p); }, 0);
      if (!sample && (n < CONFIG.leadWords[0] || n > CONFIG.leadWords[1])) out.push(where + ": " + n + " words; a lead needs " + CONFIG.leadWords.join("–") + ".");
    } else {
      if (!Array.isArray(st.body) || !st.body.length || st.body.some(function (p) { return !String(p).trim(); })) out.push(where + ": body is empty.");
      n = storyParagraphs(st).reduce(function (a, p) { return a + words(p); }, 0);
      if (!sample && (n < CONFIG.briefWords[0] || n > CONFIG.briefWords[1])) out.push(where + ": " + n + " words; a brief needs " + CONFIG.briefWords.join("–") + ".");
    }
    if (!Array.isArray(st.sources)) out.push(where + ": sources must be a list (it can be empty only for samples).");
    else {
      if (!sample && !st.sources.length) out.push(where + ": needs at least one source.");
      st.sources.forEach(function (s, i) {
        if (!s.name || !isHttps(s.url)) out.push(where + ": source " + (i + 1) + " needs a name and an https link.");
        if (s.kind && ["primary", "reporting", "opinion"].indexOf(s.kind) < 0) out.push(where + ": source " + (i + 1) + " kind must be primary, reporting or opinion.");
      });
    }
    if (st.photo != null) checkPhoto(st.photo, where + " photo", out);
    if (!st.review || st.review.facts !== true || st.review.photo !== true) out.push(where + ": not reviewed (set review.facts and review.photo to true once checked).");
    (st.corrections || []).forEach(function (c, i) {
      if (!isDateKey(c.date) || (ed.date && c.date < ed.date) || !c.note) out.push(where + ": correction " + (i + 1) + " needs a date on or after the edition date and a note.");
    });
  }
  function checkPhoto(p, where, out) {
    if (typeof p.src !== "string" || p.src.indexOf(CONFIG.photoDir) !== 0 || /\.\.|^\//.test(p.src)) out.push(where + ": src must be a file in " + CONFIG.photoDir + ".");
    if (!(p.width > 0) || !(p.height > 0)) out.push(where + ": width and height (in pixels) are needed so the page doesn't shift while it loads.");
    ["alt", "caption", "credit", "licence", "permission"].forEach(function (k) { if (!p[k] || !String(p[k]).trim()) out.push(where + ": " + k + " is empty."); });
    if (!isHttps(p.assetUrl)) out.push(where + ": assetUrl (the photo's original page) must be an https link.");
    if (p.licenceUrl && !isHttps(p.licenceUrl)) out.push(where + ": licenceUrl must be an https link.");
    if (p.filePhoto && p.taken && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(p.taken)) out.push(where + ": taken must look like 2024, 2024-09 or 2024-09-06.");
  }
  function validateEdition(ed) {
    var out = [], slugs = {};
    if (!ed || typeof ed !== "object") return { ok: false, problems: ["Not an edition."] };
    var name = ed.sample ? "sample" : (ed.date || "?");
    if (ed.sample) {
      if (!ed.label) out.push(name + ": a sample needs a label, e.g. \"Sample edition\".");
    } else {
      if (!isDateKey(ed.date)) out.push(name + ": date must be YYYY-MM-DD.");
      if (ed.id !== "daily-edit-" + ed.date) out.push(name + ": id must be \"daily-edit-" + ed.date + "\".");
      var t = new Date(ed.publishedAt);
      if (!ed.publishedAt || isNaN(t) || !/[+-]\d{2}:\d{2}$|Z$/.test(ed.publishedAt)) out.push(name + ": publishedAt must be a time with a zone, e.g. 2026-12-06T07:30:00+08:00.");
      else if (isDateKey(ed.date) && editionDate(t) < editionDate(new Date(Date.parse(ed.date + "T00:00:00+08:00") - 864e5)))
        out.push(name + ": publishedAt (" + editionDate(t) + " in Singapore) is more than a day before the edition date."); // early publishing is fine; pages show an edition from its date on
    }
    if (ed.status !== "published") out.push(name + ": status is \"" + ed.status + "\", not \"published\".");
    var secs = ed.sections || {}, keys = Object.keys(secs);
    if (!keys.length) out.push(name + ": has no sections.");
    keys.forEach(function (k) {
      if (CONFIG.sections.indexOf(k) < 0) { out.push(name + ": unknown section \"" + k + "\" (use singapore or global)."); return; }
      var s = secs[k], where = name + " " + k;
      checkStory(s.lead, where + " lead", true, ed, out, slugs);
      if (!Array.isArray(s.briefs) || s.briefs.length !== CONFIG.briefs) out.push(where + ": needs exactly " + CONFIG.briefs + " briefs.");
      else s.briefs.forEach(function (b, i) { checkStory(b, where + " brief " + (i + 1), false, ed, out, slugs); });
    });
    return { ok: !out.length, problems: out };
  }
  function validatePack(list) {
    var out = [], seen = {};
    list.forEach(function (ed, i) {
      out = out.concat(validateEdition(ed).problems);
      if (ed.sample) return;
      if (seen[ed.date]) out.push(ed.date + ": published twice.");
      seen[ed.date] = true;
      var prev = list.slice(0, i).filter(function (e) { return !e.sample; }).pop();
      if (prev && prev.date <= ed.date) out.push(ed.date + ": editions must be listed newest first.");
    });
    return { ok: !out.length, problems: out };
  }

  /* ---------- Finding editions ---------- */
  function published(list) { return (list || []).filter(function (e) { return !e.sample && e.status === "published"; }); }
  function samples(list) { return (list || []).filter(function (e) { return e.sample; }); }
  function byDate(list, date) { return published(list).filter(function (e) { return e.date === date; })[0] || null; }
  // newest edition on or before `date` that has `section` (any section if omitted)
  function latestOnOrBefore(list, date, section) {
    return published(list).filter(function (e) { return e.date <= date && (!section || e.sections[section]); })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0] || null;
  }

  /* ---------- Archive filters ---------- */
  function months(list, today) {
    today = today || editionDate(new Date());
    var m = {}; published(list).forEach(function (e) { if (e.date <= today) m[e.date.slice(0, 7)] = true; });
    return Object.keys(m).sort().reverse();
  }
  // q: words to find (all must match), month: "YYYY-MM" or "", section: "all" | "singapore" | "global"
  // f.today hides editions dated later (published early); defaults to today in Singapore
  function archive(list, f) {
    f = f || {};
    var today = f.today || editionDate(new Date());
    var terms = haystack(f.q).trim().split(/\s+/).filter(Boolean), sec = CONFIG.sections.indexOf(f.section) >= 0 ? f.section : "all";
    var groups = [];
    published(list).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).forEach(function (ed) {
      if (ed.date > today) return;
      if (f.month && ed.date.slice(0, 7) !== f.month) return;
      var cols = {};
      CONFIG.sections.forEach(function (k) {
        var s = ed.sections[k];
        if (!s || (sec !== "all" && sec !== k)) return;
        var stories = [s.lead].concat(s.briefs || []);
        if (hasAll(haystack(stories.map(storyText).join(" ")), terms)) {
          var also = terms.length ? (s.briefs || []).filter(function (b) {
            return hasAll(haystack(storyText(b)), terms);
          }).map(function (b) { return b.headline; }) : [];
          cols[k] = { lead: s.lead, also: also };
        }
      });
      if (!Object.keys(cols).length) return;
      var mk = ed.date.slice(0, 7), grp = groups[groups.length - 1];
      if (!grp || grp.month !== mk) groups.push(grp = { month: mk, label: monthLabel(mk), rows: [] });
      grp.rows.push({ date: ed.date, columns: cols });
    });
    return groups;
  }

  g.KomorebiDailyEdit = {
    CONFIG: CONFIG, editionDate: editionDate, isDateKey: isDateKey, longDate: longDate, shortDate: shortDate,
    monthLabel: monthLabel, monthShort: monthShort, words: words, storyText: storyText, storyParagraphs: storyParagraphs,
    validateEdition: validateEdition, validatePack: validatePack, published: published, samples: samples,
    byDate: byDate, latestOnOrBefore: latestOnOrBefore, months: months, archive: archive
  };
})(typeof window !== "undefined" ? window : this);
