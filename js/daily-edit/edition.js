/*
 * Komorebi — The Daily Edit: Singapore and Global pages
 * ------------------------------------------------------------------
 * daily-edit/singapore.html and daily-edit/global.html. The section comes
 * from <body data-page>. Which edition is shown:
 *
 *   ?date=YYYY-MM-DD   that dated edition (from the archive), with
 *                      "Back to Archive" and a link to the other section
 *   ?sample=1          the sample edition, labelled as a sample
 *   (nothing)          the latest published edition with this section, on or
 *                      before today in Singapore. If today's isn't published,
 *                      a note says so and the real date is shown.
 *
 * The archive's filters (q, month, section) ride along in the links so
 * "Back to Archive" returns to the same view.
 */
(function () {
  "use strict";
  var DE = window.KomorebiDailyEdit, ALL = window.DAILY_EDIT_EDITIONS || [];
  var section = document.body.getAttribute("data-page");
  var other = section === "singapore" ? "global" : "singapore";
  var params = new URLSearchParams(location.search);
  var ROOT = "../"; // pages live in daily-edit/, paths in the data are from the site root

  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === "text") n.textContent = v;
      else if (k === "class") n.className = v;
      else n.setAttribute(k, v === true ? "" : v);
    });
    (kids || []).forEach(function (c) { if (c != null) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }

  // archive state carried through links
  function archiveQuery() {
    var q = new URLSearchParams();
    ["q", "month", "section"].forEach(function (k) { var v = params.get(k); if (v && !(k === "section" && v === "all")) q.set(k, v); });
    return q;
  }
  function withArchive(base, extra) {
    var q = archiveQuery();
    Object.keys(extra || {}).forEach(function (k) { q.set(k, extra[k]); });
    var s = q.toString();
    return base + (s ? "?" + s : "");
  }

  /* ---------- choose the edition ---------- */
  var today = DE.editionDate(new Date());
  var ed = null, mode = "latest", note = "";
  if (params.get("sample")) {
    ed = DE.samples(ALL)[0] || null; mode = "sample";
  } else if (params.get("date")) {
    var d = params.get("date");
    mode = "dated";
    ed = DE.isDateKey(d) && d <= today ? DE.byDate(ALL, d) : null;
    if (!ed || !ed.sections[section]) {
      ed = null;
      note = DE.isDateKey(d)
        ? "There’s no " + DE.CONFIG.names[section] + " section in the edition for " + DE.longDate(d) + "."
        : "That link doesn’t point to a date.";
    }
  } else {
    ed = DE.latestOnOrBefore(ALL, today, section);
    if (ed && ed.date !== today) note = "Today’s edition isn’t published yet. This is the latest " + DE.CONFIG.names[section] + " edition, from " + DE.longDate(ed.date) + ".";
    if (!ed) { ed = DE.samples(ALL)[0] || null; mode = "sample"; note = "No editions have been published yet. Here is the sample edition."; }
  }

  /* ---------- dateline, notices, edition links ---------- */
  var dateEl = $("edition-date");
  if (ed && ed.sample) {
    dateEl.textContent = ed.label || "Sample edition";
    document.body.classList.add("is-sample");
  } else if (ed) {
    dateEl.textContent = "";
    dateEl.appendChild(el("time", { datetime: ed.date, text: DE.longDate(ed.date) }));
    document.title = DE.CONFIG.names[section] + ", " + DE.shortDate(ed.date) + " · The Daily Edit · Komorebi";
  } else dateEl.textContent = "";

  if (note) { $("notice").textContent = note; $("notice").hidden = false; }

  var nav = $("edition-nav");
  if (mode === "dated" || mode === "sample") {
    nav.appendChild(el("a", { class: "de-edition-nav__back", href: withArchive("archive.html"), text: "← Back to Archive" }));
    if (ed && ed.sections[other]) {
      var href = mode === "sample" ? other + ".html?sample=1" : withArchive(other + ".html", { date: ed.date });
      nav.appendChild(el("a", { class: "de-edition-nav__other", href: href }, [
        el("span", { class: "de-edition-nav__label", text: mode === "sample" ? "Also in the sample: " : "Also in this edition: " }),
        DE.CONFIG.titles[other] + " →"
      ]));
    }
    nav.hidden = false;
  }

  /* ---------- stories ---------- */
  var paper = $("paper");
  paper.textContent = "";
  if (!ed) {
    paper.appendChild(el("p", { class: "de-empty" }, ["Browse the ", el("a", { href: withArchive("archive.html"), text: "Edition Archive" }), " for the editions that were published."]));
    return;
  }
  var sec = ed.sections[section];

  function sourcesNote(st, id) {
    if (!st.sources || !st.sources.length) return null;
    return el("aside", { class: "de-sources", "aria-labelledby": id }, [
      el("h3", { class: "de-sources__title", id: id, text: "Sources" }),
      el("ul", {}, st.sources.map(function (s) {
        return el("li", {}, [el("a", { href: s.url, target: "_blank", rel: "noopener noreferrer", text: s.name }),
          s.kind === "opinion" ? " (opinion)" : null]);
      }))
    ]);
  }
  function corrections(st) {
    if (!st.corrections || !st.corrections.length) return null;
    return el("div", { class: "de-correction" }, st.corrections.map(function (c) {
      return el("p", {}, [el("strong", { text: "Correction, " + DE.longDate(c.date) + ": " }), c.note]);
    }));
  }
  function monthYear(t) {
    if (!t) return "";
    if (/^\d{4}$/.test(t)) return t;
    return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(t.slice(0, 7) + "-01T00:00:00Z"));
  }
  function figure(p) {
    var img = el("img", { src: ROOT + p.src, width: p.width, height: p.height, alt: p.alt, decoding: "async" });
    img.style.aspectRatio = p.width + " / " + p.height;
    var credit = el("span", { class: "de-photo__credit" }, [
      "Photo: ",
      el("a", { href: p.assetUrl, target: "_blank", rel: "noopener noreferrer", text: p.credit + (p.agency ? " / " + p.agency : "") }),
      p.licence ? ", " : null,
      p.licence ? (p.licenceUrl ? el("a", { href: p.licenceUrl, target: "_blank", rel: "noopener noreferrer license", text: p.licence }) : p.licence) : null,
      p.modified ? " (" + p.modified.replace(/\.$/, "").toLowerCase() + ")" : null
    ]);
    var cap = el("figcaption", { class: "de-photo__caption" }, [
      p.filePhoto ? el("span", { class: "de-photo__file", text: "File photo" + (p.taken ? ", " + monthYear(p.taken) : "") + ". " }) : null,
      p.caption + " ",
      credit
    ]);
    var fig = el("figure", { class: "de-photo" }, [el("div", { class: "de-photo__frame" }, [img]), cap]);
    img.addEventListener("error", function () { fig.classList.add("is-missing"); img.alt = ""; }, { once: true });
    return fig;
  }

  var L = sec.lead;
  var lead = el("article", { class: "de-lead" + (L.photo ? "" : " de-lead--text"), "aria-labelledby": "lead-h" }, [
    el("h2", { class: "de-headline", id: "lead-h", text: L.headline }),
    corrections(L),
    L.photo ? figure(L.photo) : null,
    el("p", { class: "de-standfirst", text: L.standfirst })
  ]);
  (L.sections || []).forEach(function (s) {
    lead.appendChild(el("section", { class: "de-part" }, [el("h3", { class: "de-part__title", text: s.heading })]
      .concat(s.paragraphs.map(function (p) { return el("p", { text: p }); }))));
  });
  var ls = sourcesNote(L, "lead-src"); if (ls) lead.appendChild(ls);

  var brief = el("aside", { class: "de-briefs", "aria-labelledby": "brief-h" }, [
    el("h2", { class: "de-label", id: "brief-h", text: "In Brief" })
  ]);
  sec.briefs.forEach(function (b, i) {
    var a = el("article", { class: "de-brief", "aria-labelledby": "brief-" + i }, [
      el("h3", { class: "de-brief__headline", id: "brief-" + i, text: b.headline }),
      corrections(b)
    ].concat(b.body.map(function (p) { return el("p", { text: p }); })));
    var s = sourcesNote(b, "brief-src-" + i); if (s) a.appendChild(s);
    brief.appendChild(a);
  });

  paper.appendChild(lead);
  paper.appendChild(brief);
})();
