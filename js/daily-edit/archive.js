/*
 * Komorebi — The Daily Edit: Edition Archive (daily-edit/archive.html)
 * ------------------------------------------------------------------
 * Lists every published edition, newest first, grouped by month. Each row
 * shows the date and the Singapore and Global lead headlines; a section that
 * wasn't published that day is left out. The search, month and section
 * filters combine, and live in the address (?q=&month=&section=) so a
 * refresh, a shared link or "Back to Archive" shows the same view.
 */
(function () {
  "use strict";
  var DE = window.KomorebiDailyEdit, ALL = window.DAILY_EDIT_EDITIONS || [];
  var form = document.getElementById("filters"), qEl = document.getElementById("q"), mEl = document.getElementById("month");
  var out = document.getElementById("archive"), count = document.getElementById("result-count");

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k]; if (v == null) return;
      if (k === "text") n.textContent = v; else if (k === "class") n.className = v; else n.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c != null) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }

  DE.months(ALL).forEach(function (m) { mEl.appendChild(el("option", { value: m, text: DE.monthLabel(m) })); });

  // read the filters from the address
  var p = new URLSearchParams(location.search);
  qEl.value = p.get("q") || "";
  if (p.get("month") && DE.months(ALL).indexOf(p.get("month")) >= 0) mEl.value = p.get("month");
  var secParam = DE.CONFIG.sections.indexOf(p.get("section")) >= 0 ? p.get("section") : "all";
  form.querySelector('input[name="section"][value="' + secParam + '"]').checked = true;

  function state() {
    return { q: qEl.value.trim(), month: mEl.value, section: form.querySelector('input[name="section"]:checked').value };
  }
  function query(f, extra) {
    var q = new URLSearchParams();
    if (extra) Object.keys(extra).forEach(function (k) { q.set(k, extra[k]); });
    if (f.q) q.set("q", f.q);
    if (f.month) q.set("month", f.month);
    if (f.section !== "all") q.set("section", f.section);
    var s = q.toString(); return s ? "?" + s : "";
  }

  function draw() {
    var f = state(), groups = DE.archive(ALL, f);
    history.replaceState(null, "", location.pathname + query(f));
    document.body.setAttribute("data-filter", f.section);
    out.textContent = "";
    var rows = groups.reduce(function (n, g) { return n + g.rows.length; }, 0);
    if (!rows) {
      var any = DE.published(ALL).length;
      out.appendChild(el("p", { class: "de-empty" }, [
        any ? "No editions match " + (f.q ? "“" + f.q + "”" : "these filters") + (f.month ? " in " + DE.monthLabel(f.month) : "") + ". "
            : "No editions have been published yet. ",
        any ? el("button", { type: "button", class: "de-linkbtn", id: "clear", text: "Clear the filters" }) : null
      ]));
      var c = document.getElementById("clear");
      if (c) c.addEventListener("click", function () {
        qEl.value = ""; mEl.value = ""; form.querySelector('input[value="all"]').checked = true; draw(); qEl.focus();
      });
      count.textContent = "No editions found.";
      return;
    }
    count.textContent = rows + (rows === 1 ? " edition" : " editions") + " shown.";
    groups.forEach(function (g) {
      var hid = "m-" + g.month;
      var sec = el("section", { class: "de-month", "aria-labelledby": hid }, [
        el("h2", { class: "de-month__title", id: hid }, [el("span", { text: g.label })])
      ]);
      var list = el("ol", { class: "de-rows" });
      g.rows.forEach(function (r) {
        var d = r.date.split("-");
        var li = el("li", { class: "de-row" }, [
          el("time", { class: "de-day", datetime: r.date, "aria-label": DE.longDate(r.date) }, [
            el("span", { class: "de-day__num", text: String(+d[2]) }),
            el("span", { class: "de-day__mon", text: DE.monthShort(r.date) })
          ])
        ]);
        var cols = el("div", { class: "de-row__cols" });
        DE.CONFIG.sections.forEach(function (k) {
          var c = r.columns[k];
          if (!c) return;
          cols.appendChild(el("div", { class: "de-row__col de-row__col--" + k }, [
            el("span", { class: "de-tag", text: DE.CONFIG.names[k] }),
            el("a", { class: "de-row__link", href: k + ".html" + query(f, { date: r.date }) }, [
              el("span", { class: "de-row__headline", text: c.lead.headline }), el("span", { "aria-hidden": "true", text: " →" })
            ]),
            c.also.length ? el("p", { class: "de-row__also", text: "In Brief: " + c.also.join(" · ") }) : null
          ]));
        });
        li.appendChild(cols);
        list.appendChild(li);
      });
      sec.appendChild(list);
      out.appendChild(sec);
    });
  }

  var t;
  qEl.addEventListener("input", function () { clearTimeout(t); t = setTimeout(draw, 160); });
  mEl.addEventListener("change", draw);
  form.addEventListener("change", function (e) { if (e.target.name === "section") draw(); });
  form.addEventListener("submit", function (e) { e.preventDefault(); draw(); });
  draw();
})();
