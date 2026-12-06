/* =====================================================================
   Komorebi — app logic (plain JS, no build step)
   The Home dashboard (index.html). Calendar tasks, the to-do list and
   study notes are stored in this browser's localStorage.
   ===================================================================== */
(function () {
  "use strict";

  var NOTES_KEY = "komorebi.notes.v1";   // { folderId: [{id, title, body, updated}] }
  var TODO_KEY = "komorebi.todo.v1";     // [{id, text, done}]: the To-do List, kept apart from the Calendar's dated tasks
  var FOLDERS_KEY = "komorebi.folders.v1"; // [{id, name}]: the Study Notes folders, once one is added or removed

  // the starting folders; adding or removing one saves the list under FOLDERS_KEY
  var FOLDERS = [
    { id: "math",      name: "Math" },
    { id: "cs",        name: "CS / Programming" },
    { id: "finance",   name: "Finance" },
    { id: "language",  name: "Language (日本語)" },
    { id: "reading",   name: "Reading Notes" },
    { id: "resources", name: "Resources" }
  ];

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else node.setAttribute(k, v === true ? "" : v);
    });
    (children || []).forEach(function (c) { if (c) node.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return node;
  }
  function icon(name) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "icon");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    var use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#i-" + name);
    svg.appendChild(use);
    return svg;
  }
  var store = {
    get: function (key, fallback) {
      try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
      catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage full or blocked */ }
    }
  };
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function pad(n) { return String(n).padStart(2, "0"); }
  function dateKey(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function startOfDay(d) { var c = new Date(d); c.setHours(0, 0, 0, 0); return c; }
  function sameDay(a, b) { return dateKey(a) === dateKey(b); }

  // development only: ?art=off hides the artwork to check the plain layout
  if (/[?&]art=off\b/.test(location.search)) document.documentElement.classList.add("dev-no-art");

  /* ---------- missing artwork: show the expected path instead ---------- */
  function markMissing(img) {
    var path = img.getAttribute("src");
    var box = el("span", { class: "art-missing " + img.className.replace(/\bart\b/, ""), title: "Missing artwork", "aria-hidden": "true" }, ["missing: " + path]);
    img.replaceWith(box);
  }
  Array.prototype.forEach.call(document.images, function (img) {
    if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) markMissing(img);
    else img.addEventListener("error", function () { markMissing(img); }, { once: true });
  });

  /* =====================================================================
     0. Clock: the browser's local time, like the Calendar
     ===================================================================== */
  (function clock() {
    var hEl = $("#clock-h"), mEl = $("#clock-m"), apEl = $("#clock-ampm"), dayEl = $("#clock-day"), textEl = $("#clock-text");
    if (!hEl) return;
    var dayFmt = new Intl.DateTimeFormat("en-US", { weekday: "long" });
    var timer = null;
    function tick() {
      var now = new Date(), h = now.getHours(), h12 = h % 12 || 12, ap = h < 12 ? "AM" : "PM", day = dayFmt.format(now);
      hEl.textContent = pad(h12);
      mEl.textContent = pad(now.getMinutes());
      apEl.textContent = ap;
      dayEl.textContent = day;
      textEl.textContent = "The time is " + h12 + ":" + pad(now.getMinutes()) + " " + ap + ", " + day + ".";
      clearTimeout(timer);
      // next minute boundary (plus a little, so the minute has turned)
      timer = setTimeout(tick, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50);
    }
    tick();
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") tick(); });
    window.addEventListener("pageshow", function (e) { if (e.persisted) tick(); });
  })();

  /* =====================================================================
     1. Calendar + the selected day's agenda
     ===================================================================== */
  var today = startOfDay(new Date());
  var selected = new Date(today);
  var view = new Date(today.getFullYear(), today.getMonth(), 1);

  // Tasks, events and monthly notes live in js/calendar/store.js, shared
  // with the full Calendar page (calendar.html).
  var CS = window.KomorebiCalendarStore;
  CS.seedIfEmpty();
  function tasksFor(d) { return CS.tasksFor(dateKey(d)); }
  // the day the person picked; until then, the widget shows today without
  // passing a date to the full page
  var picked = false;

  var monthFmt = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
  var longFmt = new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  var agendaDateFmt = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });
  var weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: "long" });
  var timeFmt = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

  var daysEl = $("#cal-days");
  var monthEl = $("#cal-month");

  var openLink = $("#cal-open");
  function updateOpenLink() {
    var y = view.getFullYear(), m = view.getMonth();
    var q = "?month=" + CS.monthKey(y, m);
    if (picked && selected.getFullYear() === y && selected.getMonth() === m) q += "&date=" + dateKey(selected);
    openLink.setAttribute("href", "calendar.html" + q);
  }

  function renderCalendar(focusSelected) {
    monthEl.textContent = monthFmt.format(view);
    updateOpenLink();
    daysEl.textContent = "";
    var y = view.getFullYear(), m = view.getMonth();
    // weeks start on Monday; always six rows, so the month never changes the row's height
    var offset = (new Date(y, m, 1).getDay() + 6) % 7;
    var count = new Date(y, m + 1, 0).getDate();
    var total = 42;

    var selInView = selected.getFullYear() === y && selected.getMonth() === m;
    var todayInView = today.getFullYear() === y && today.getMonth() === m;
    // "today" appears only when the widget has moved away from today
    $("#cal-today").hidden = todayInView && sameDay(selected, today);
    var tabDay = selInView ? selected.getDate() : todayInView ? today.getDate() : 1;

    var evs = CS.eventsByDay(y, m);
    for (var i = 0; i < total; i++) {
      var dayNum = i - offset + 1;
      if (dayNum < 1 || dayNum > count) { daysEl.appendChild(el("span", { class: "day day--blank", "aria-hidden": "true" })); continue; }
      var d = new Date(y, m, dayNum);
      var n = tasksFor(d).length, ne = (evs[dateKey(d)] || []).length;
      var isToday = sameDay(d, today), isSel = sameDay(d, selected);
      var label = longFmt.format(d) + (isToday ? ", today" : "") +
        (ne ? ", " + ne + (ne === 1 ? " event" : " events") : "") +
        (n ? ", " + n + (n === 1 ? " task" : " tasks") : "");
      var btn = el("button", {
        type: "button",
        class: "day" + (isToday ? " is-today" : "") + (isSel ? " is-selected" : "") + (n || ne ? " has-tasks" : ""),
        "data-date": dateKey(d),
        "aria-label": label,
        "aria-pressed": isSel ? "true" : "false",
        "aria-current": isToday ? "date" : null,
        tabindex: dayNum === tabDay ? "0" : "-1"
      }, [el("span", { class: "day__num", text: String(dayNum) })]);
      daysEl.appendChild(btn);
    }
    if (focusSelected) {
      var f = daysEl.querySelector('[tabindex="0"]');
      if (f) f.focus();
    }
  }

  function selectDate(d, focus) {
    selected = startOfDay(d);
    picked = true;
    if (selected.getMonth() !== view.getMonth() || selected.getFullYear() !== view.getFullYear()) {
      view = new Date(selected.getFullYear(), selected.getMonth(), 1);
    }
    renderCalendar(focus);
    renderTasks();
  }

  function shiftMonth(delta) {
    view = new Date(view.getFullYear(), view.getMonth() + delta, 1);
    renderCalendar(false);
  }

  $("#cal-prev").addEventListener("click", function () { shiftMonth(-1); });
  $("#cal-next").addEventListener("click", function () { shiftMonth(1); });
  $("#cal-today").addEventListener("click", function () { selectDate(today, true); });

  daysEl.addEventListener("click", function (e) {
    var btn = e.target.closest(".day[data-date]");
    if (!btn) return;
    var p = btn.dataset.date.split("-");
    selectDate(new Date(+p[0], +p[1] - 1, +p[2]), true);
  });

  daysEl.addEventListener("keydown", function (e) {
    var btn = e.target.closest(".day[data-date]");
    if (!btn) return;
    var p = btn.dataset.date.split("-");
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in moves) d.setDate(d.getDate() + moves[e.key]);
    else if (e.key === "PageUp") d.setMonth(d.getMonth() - 1);
    else if (e.key === "PageDown") d.setMonth(d.getMonth() + 1);
    else if (e.key === "Home") d.setDate(d.getDate() - (d.getDay() + 6) % 7);
    else if (e.key === "End") d.setDate(d.getDate() + (6 - (d.getDay() + 6) % 7));
    else return;
    e.preventDefault();
    selectDate(d, true);
  });

  /* agenda: the selected day's events (read-only here) and tasks */
  var listEl = $("#task-list");
  var titleEl = $("#tasks-title");
  var agendaDateEl = $("#agenda-date");
  var eventsEl = $("#agenda-events");
  var form = $("#task-form");
  var input = $("#task-input");

  function eventTime(e) {
    if (e.allDay || !e.start) return "All day";
    var p = e.start.split(":");
    return timeFmt.format(new Date(2000, 0, 1, +p[0], +p[1]));
  }

  function renderTasks(focusSel) {
    var isToday = sameDay(selected, today);
    titleEl.textContent = isToday ? "Today" : weekdayFmt.format(selected);
    agendaDateEl.textContent = agendaDateFmt.format(selected);
    input.setAttribute("aria-label", "New task for " + longFmt.format(selected));

    var evs = CS.eventsFor(dateKey(selected));
    eventsEl.textContent = "";
    eventsEl.hidden = !evs.length;
    evs.forEach(function (e) {
      eventsEl.appendChild(el("li", null, [el("span", { class: "ev-time", text: eventTime(e) }), el("span", { text: e.title })]));
    });

    listEl.textContent = "";
    var items = tasksFor(selected);
    if (!items.length && !evs.length) {
      listEl.appendChild(el("li", { class: "agenda__empty", text: "Nothing planned yet." }));
    }
    items.forEach(function (t) {
      var cb = el("input", { type: "checkbox", "data-id": t.id, checked: t.done });
      var li = el("li", { class: "task" + (t.done ? " is-done" : "") }, [
        el("label", null, [cb, el("span", { class: "task__text", text: t.text })]),
        el("button", { type: "button", class: "task__remove", "data-remove": t.id, "aria-label": "Remove task: " + t.text }, [icon("x")])
      ]);
      listEl.appendChild(li);
    });
    if (focusSel) { var f = listEl.querySelector(focusSel); if (f) f.focus(); }
  }

  listEl.addEventListener("change", function (e) {
    if (!e.target.matches('input[type="checkbox"]')) return;
    if (!CS.setTaskDone(dateKey(selected), e.target.dataset.id, e.target.checked)) { renderTasks(); return; }
    e.target.closest(".task").classList.toggle("is-done", e.target.checked);
  });

  listEl.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-remove]");
    if (!btn) return;
    var k = dateKey(selected);
    var idx = CS.tasksFor(k).findIndex(function (x) { return x.id === btn.dataset.remove; });
    if (idx < 0 || !CS.removeTask(k, btn.dataset.remove)) return;
    var arr = CS.tasksFor(k);
    // keep keyboard focus in a sensible place
    var next = arr[idx] || arr[idx - 1];
    renderTasks(next ? '[data-remove="' + next.id + '"]' : null);
    if (!next) input.focus();
    renderCalendar(false);
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) { input.focus(); return; }
    CS.addTask(dateKey(selected), text);
    input.value = "";
    renderTasks();
    renderCalendar(false);
    input.focus();
  });

  renderCalendar(false);
  renderTasks();

  // Coming back from the Calendar page (or another tab): show what changed.
  function refreshCalendar() {
    var now = startOfDay(new Date());
    if (!sameDay(now, today)) { if (!picked) { selected = new Date(now); } today = now; }
    renderCalendar(false);
    renderTasks();
  }
  window.addEventListener("pageshow", function (e) { if (e.persisted) refreshCalendar(); });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") refreshCalendar(); });
  window.addEventListener("storage", function (e) { if (!e.key || e.key === CS.KEYS.tasks || e.key === CS.KEYS.events) refreshCalendar(); });

  /* =====================================================================
     1b. To-do List: undated tasks, separate from the Calendar's
     ===================================================================== */
  (function todo() {
    var listEl = $("#todo-list"), formEl = $("#todo-form"), inputEl = $("#todo-input");
    if (!listEl) return;
    function load() { var a = store.get(TODO_KEY, []); return Array.isArray(a) ? a.filter(function (t) { return t && typeof t.text === "string"; }) : []; }
    var items = load();
    function save() { store.set(TODO_KEY, items); }
    function render(focusSel) {
      listEl.textContent = "";
      items.forEach(function (t) {
        listEl.appendChild(el("li", { class: "todo__item" + (t.done ? " is-done" : "") }, [
          el("label", null, [el("input", { type: "checkbox", "data-id": t.id, checked: !!t.done }), el("span", { class: "task__text", text: t.text })]),
          el("button", { type: "button", class: "task__remove", "data-remove": t.id, "aria-label": "Remove: " + t.text }, [icon("x")])
        ]));
      });
      if (focusSel) { var f = listEl.querySelector(focusSel); if (f) f.focus(); }
    }
    formEl.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = inputEl.value.trim().slice(0, 100);
      if (!text) { inputEl.focus(); return; }
      items = load();
      items.push({ id: uid(), text: text, done: false });
      save();
      inputEl.value = "";
      render();
      listEl.scrollTop = listEl.scrollHeight;
    });
    listEl.addEventListener("change", function (e) {
      if (!e.target.matches('input[type="checkbox"]')) return;
      items = load();
      var t = items.find(function (x) { return x.id === e.target.dataset.id; });
      if (!t) { render(); return; }
      t.done = e.target.checked;
      save();
      e.target.closest(".todo__item").classList.toggle("is-done", t.done);
    });
    listEl.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-remove]");
      if (!btn) return;
      items = load();
      var i = items.findIndex(function (x) { return x.id === btn.dataset.remove; });
      if (i < 0) return;
      items.splice(i, 1);
      save();
      var next = items[i] || items[i - 1];
      render(next ? '[data-remove="' + next.id + '"]' : null);
      if (!next) inputEl.focus();
    });
    window.addEventListener("storage", function (e) { if (e.key === TODO_KEY || !e.key) { items = load(); render(); } });
    render();
  })();

  /* =====================================================================
     2. Puzzle Shortcuts
     ===================================================================== */
  var puzzles = window.PUZZLE_DESTINATIONS || {};
  document.querySelectorAll(".puzzle-tile[data-puzzle]").forEach(function (a) {
    var cfg = puzzles[a.dataset.puzzle];
    if (cfg && cfg.url) {
      a.href = cfg.url;
      if (cfg.label) a.querySelector(".puzzle-tile__label").textContent = cfg.label;
      if (cfg.newTab === false) {
        a.removeAttribute("target"); a.removeAttribute("rel");
        a.setAttribute("aria-label", cfg.label || a.textContent.trim());
      } else {
        a.setAttribute("aria-label", (cfg.label || a.textContent.trim()) + " (opens in a new tab)");
      }
    } else {
      a.removeAttribute("href");
      a.setAttribute("aria-disabled", "true");
      a.title = "Set a URL for " + a.dataset.puzzle + " in js/config.js";
    }
  });

  /* =====================================================================
     3. The Daily Edit
     ===================================================================== */
  function renderDailyEdit() {
    // One short preview per section: the latest published lead on or before
    // today in Singapore, from js/daily-edit/editions.js. Each links to its
    // section page in daily-edit/ with ?date=, which opens that dated edition.
    var DE = window.KomorebiDailyEdit, all = window.DAILY_EDIT_EDITIONS || [];
    var cols = $("#paper-columns");
    if (!DE || !cols) return;
    var todayKey = DE.editionDate(new Date());
    var sample = DE.samples(all)[0];
    var picks = DE.CONFIG.sections.map(function (k) {
      var ed = DE.latestOnOrBefore(all, todayKey, k);
      return ed ? { key: k, ed: ed, sample: false } : sample && sample.sections[k] ? { key: k, ed: sample, sample: true } : null;
    }).filter(Boolean);
    var dateFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
    // a short, complete preview: whole sentences of the lead's previewSummary
    // (or its standfirst) up to about 30 words; never cut mid-sentence
    function preview(text, max) {
      var sentences = String(text || "").trim().match(/[^.!?]+[.!?]+["\u201d\u2019)]*\s*|[^.!?]+$/g) || [];
      var out = "", words = 0;
      for (var i = 0; i < sentences.length; i++) {
        var n = sentences[i].trim().split(/\s+/).length;
        if (out && words + n > max) break;
        out += sentences[i]; words += n;
      }
      return out.trim();
    }

    cols.textContent = "";
    picks.forEach(function (p, i) {
      var lead = p.ed.sections[p.key].lead, name = DE.CONFIG.names[p.key];
      // each story opens its own dated edition inside Komorebi
      var href = "daily-edit/" + p.key + ".html" + (p.sample ? "?sample=1" : "?date=" + encodeURIComponent(p.ed.date));
      // the sidebar's edition link opens the same edition as this preview
      var navLink = document.querySelector('.side-child[data-edition="' + p.key + '"]');
      if (navLink) navLink.setAttribute("href", href);
      var dateLine = p.sample
        ? el("p", { class: "story__date", text: p.ed.label || "Sample edition" })
        : el("p", { class: "story__date" }, [el("time", { datetime: p.ed.date, text: dateFmt.format(new Date(p.ed.date + "T00:00:00Z")) })]);
      // the section tag and the edition's date share one line
      var kids = [el("div", { class: "story__text" }, [
        el("div", { class: "story__meta" }, [el("p", { class: "story__section", text: name + " News & Politics" }), dateLine]),
        el("h3", { class: "story__headline", id: "story-h-" + i }, [el("a", { class: "story__link", href: href, text: lead.headline })]),
        // the summary, with the link to the edition running on at its end
        el("p", { class: "story__summary" }, [preview(lead.previewSummary || lead.standfirst, 30) + " ",
          el("a", { class: "story__more", href: href, "aria-label": "Read the " + name + " edition: " + lead.headline, text: "Read the " + name + " edition →" })])
      ])];
      // the lead's photo only once it is approved; no photo, no image area
      var ph = lead.photo, approved = ph && ph.src && lead.review && lead.review.photo === true;
      if (approved) {
        var img = el("img", { src: ph.src, alt: ph.alt || "", width: ph.width, height: ph.height, loading: "lazy", decoding: "async" });
        // optional per-photo framing: "focus" (an object-position such as "50% 35%")
        // and "fit": "contain" for a photo that must keep its original framing
        if (ph.focus) img.style.objectPosition = ph.focus;
        var credit = [ph.credit, ph.agency].filter(Boolean).join(" / ");
        var cap = el("figcaption", null, ["Photo: " + credit + (ph.licence ? ", " : "")].concat(ph.licence ? [ph.licenceUrl ? el("a", { href: ph.licenceUrl, rel: "license noopener", target: "_blank", text: ph.licence }) : ph.licence] : []));
        var fig = el("figure", { class: "story__photo" + (ph.fit === "contain" ? " story__photo--contain" : "") }, [el("div", { class: "story__frame" }, [img]), cap]);
        img.addEventListener("error", function () { fig.remove(); evenCredits(); }, { once: true });
        kids.push(fig);
      }
      cols.appendChild(el("article", { class: "story", "aria-labelledby": "story-h-" + i }, kids));
    });
    if (!picks.length) cols.appendChild(el("p", { class: "story__summary", text: "No edition has been published yet." }));
  }
  window.renderDailyEdit = renderDailyEdit; // call again after loading a new edition
  renderDailyEdit();
  // the two credits take the same height, so the photos above them match
  function evenCredits() {
    var caps = Array.prototype.slice.call(document.querySelectorAll("#paper-columns figcaption"));
    caps.forEach(function (c) { c.style.minHeight = ""; });
    var tallest = Math.max.apply(null, caps.map(function (c) { return c.offsetHeight; }).concat(0));
    caps.forEach(function (c) { c.style.minHeight = tallest + "px"; });
  }
  evenCredits();
  window.addEventListener("resize", function () { requestAnimationFrame(evenCredits); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(evenCredits);

  /* =====================================================================
     4. Study Notes
     ===================================================================== */
  var notes = store.get(NOTES_KEY, {});
  var saved = store.get(FOLDERS_KEY, null);
  if (Array.isArray(saved)) FOLDERS = saved.filter(function (f) { return f && f.id && typeof f.name === "string"; });
  var openFolders = {};
  var addingFolder = false;
  function saveFolders() { store.set(FOLDERS_KEY, FOLDERS); }
  var editing = null; // { folder, id|null }
  var foldersEl = $("#folders");
  // "New folder" in the heading opens a name field as the list's last row
  var addBtn = $("#folder-add");
  addBtn.addEventListener("click", function () { addingFolder = true; renderNotes(); });
  var noteDateFmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

  function saveNotes() { store.set(NOTES_KEY, notes); }

  function editorFor(folderId, note) {
    var idBase = "note-" + folderId + "-" + (note ? note.id : "new");
    var title = el("input", { type: "text", id: idBase + "-title", value: note ? note.title : "", maxlength: "120", placeholder: "Title" });
    var body = el("textarea", { id: idBase + "-body", placeholder: "Write your note…" });
    body.value = note ? note.body : "";
    var f = el("form", { class: "note-editor", "aria-label": note ? "Edit note" : "New note" }, [
      el("label", { class: "visually-hidden", for: title.id, text: "Note title" }), title,
      el("label", { class: "visually-hidden", for: body.id, text: "Note text" }), body,
      el("div", { class: "note-editor__actions" }, [
        el("button", { type: "submit", class: "btn btn--primary", text: "Save" }),
        el("button", { type: "button", class: "btn", "data-act": "cancel", text: "Cancel" }),
        note ? el("button", { type: "button", class: "btn btn--danger", "data-act": "delete", text: "Delete" }) : null
      ])
    ]);
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var t = title.value.trim() || "Untitled note";
      var arr = notes[folderId] = notes[folderId] || [];
      var id;
      if (note) { note.title = t; note.body = body.value; note.updated = Date.now(); id = note.id; }
      else { id = uid(); arr.unshift({ id: id, title: t, body: body.value, updated: Date.now() }); }
      saveNotes();
      editing = null;
      renderNotes('[data-note="' + id + '"]');
    });
    f.addEventListener("click", function (e) {
      var act = e.target.closest("[data-act]");
      if (!act) return;
      if (act.dataset.act === "cancel") {
        editing = null;
        renderNotes(note ? '[data-note="' + note.id + '"]' : '[data-new="' + folderId + '"]');
      } else if (act.dataset.act === "delete") {
        if (!window.confirm('Delete the note "' + note.title + '"? This cannot be undone.')) return;
        notes[folderId] = (notes[folderId] || []).filter(function (n) { return n.id !== note.id; });
        saveNotes();
        editing = null;
        renderNotes('[data-new="' + folderId + '"]');
      }
    });
    f.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); f.querySelector('[data-act="cancel"]').click(); }
    });
    return f;
  }

  function renderNotes(focusSel) {
    foldersEl.textContent = "";
    foldersEl.parentNode.classList.toggle("is-open", FOLDERS.some(function (f) { return openFolders[f.id]; }));
    FOLDERS.forEach(function (folder) {
      var list = notes[folder.id] || [];
      var open = !!openFolders[folder.id];
      var bodyId = "folder-" + folder.id;
      var toggle = el("button", { type: "button", class: "folder__toggle", "aria-expanded": String(open), "aria-controls": bodyId, "data-folder": folder.id }, [
        el("img", { class: "pic folder__icon", src: "assets/img/icon-folder.png", alt: "", "aria-hidden": "true" }),
        el("span", { class: "folder__caret", "aria-hidden": "true", text: "▶" }),
        el("span", { class: "folder__name", text: folder.name }),
        el("span", { class: "folder__count" }, list.length ? [String(list.length), el("span", { class: "visually-hidden", text: list.length === 1 ? " note" : " notes" })] : [])
      ]);
      var body = el("div", { class: "folder__body", id: bodyId, hidden: !open });
      if (open) {
        var ul = el("ul", { class: "note-list" });
        if (editing && editing.folder === folder.id && !editing.id) ul.appendChild(el("li", null, [editorFor(folder.id, null)]));
        list.forEach(function (n) {
          if (editing && editing.folder === folder.id && editing.id === n.id) {
            ul.appendChild(el("li", null, [editorFor(folder.id, n)]));
          } else {
            ul.appendChild(el("li", { class: "note-item" }, [
              el("button", { type: "button", class: "note-item__open", "data-note": n.id, "data-in": folder.id, "aria-label": "Edit note: " + n.title }, [
                el("span", { class: "note-item__title", text: n.title }),
                el("span", { class: "note-item__date", text: noteDateFmt.format(new Date(n.updated)) })
              ])
            ]));
          }
        });
        if (!list.length && !(editing && editing.folder === folder.id)) body.appendChild(el("p", { class: "notes__empty", text: "No notes here yet." }));
        body.appendChild(ul);
        body.appendChild(el("button", { type: "button", class: "btn", "data-new": folder.id }, [icon("plus"), "New note"]));
      }
      var remove = el("button", { type: "button", class: "folder__remove", "data-remove-folder": folder.id, "aria-label": "Remove the folder " + folder.name }, [icon("x")]);
      foldersEl.appendChild(el("li", { class: "folder" }, [el("div", { class: "folder__row" }, [toggle, remove]), body]));
    });
    // the last row adds a folder: a button, or while naming one, a small form
    if (addingFolder) {
      var nameIn = el("input", { type: "text", id: "folder-new-name", maxlength: "40", placeholder: "Folder name", autocomplete: "off" });
      var addForm = el("form", { class: "folder__new" }, [
        el("img", { class: "pic folder__icon", src: "assets/img/icon-folder.png", alt: "", "aria-hidden": "true" }),
        el("label", { class: "visually-hidden", for: "folder-new-name", text: "New folder name" }), nameIn,
        el("button", { type: "submit", class: "folder__new-btn", text: "Add" }),
        el("button", { type: "button", class: "folder__new-btn", "data-cancel-folder": "", text: "Cancel" })
      ]);
      addForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var name = nameIn.value.trim();
        if (!name) { nameIn.focus(); return; }
        var id = "f-" + uid();
        FOLDERS.push({ id: id, name: name });
        saveFolders();
        addingFolder = false;
        renderNotes('[data-folder="' + id + '"]');
      });
      addForm.addEventListener("keydown", function (e) {
        if (e.key === "Escape") { e.preventDefault(); addingFolder = false; renderNotes(); addBtn.focus(); }
      });
      foldersEl.appendChild(el("li", { class: "folder folder--add" }, [addForm]));
    }
    if (focusSel === "#folder-add") addBtn.focus();
    else if (focusSel) { var f = foldersEl.querySelector(focusSel); if (f) f.focus(); }
    else if (addingFolder) { var n = foldersEl.querySelector("#folder-new-name"); if (n) n.focus(); }
    else if (editing) { var t = foldersEl.querySelector(".note-editor input"); if (t) t.focus(); }
    fitBooks();
  }

  // The book stack sits at the foot of Study Notes. Each folder row beside it
  // stops where the art's outline begins (shell, then each book, from the top);
  // if that would cut a folder's name short, the art moves below the list.
  var BOOK_EDGE = [[0, .43], [.1, .37], [.2, .33], [.3, .24], [.4, .09], [.55, .02], [.6, 0]]; // [fraction down the art, where its left edge is]
  // widths to try before the art moves below the list
  var BOOK_SIZES = ["150px", "140px", "130px"];
  function fitBooks() {
    var notesEl = foldersEl.parentNode;
    notesEl.classList.remove("books-below");
    for (var i = 0; i < BOOK_SIZES.length; i++) {
      notesEl.style.setProperty("--books-share", BOOK_SIZES[i]);
      if (fitBooksAt(notesEl)) return;
    }
    notesEl.style.removeProperty("--books-share");
    Array.prototype.forEach.call(foldersEl.querySelectorAll(".folder"), function (r) { r.style.marginRight = ""; });
    notesEl.classList.add("books-below");
  }
  function fitBooksAt(notesEl) {
    var art = notesEl.querySelector(".notes__books");
    var rows = Array.prototype.slice.call(foldersEl.querySelectorAll(".folder"));
    rows.forEach(function (r) { r.style.marginRight = ""; });
    if (!art || !art.offsetWidth || getComputedStyle(art).position !== "absolute") return true;
    var a = art.getBoundingClientRect(), right = notesEl.getBoundingClientRect().right;
    rows.forEach(function (row) {
      var head = row.querySelector(".folder__toggle, .folder__new");
      if (!head) return;
      var t = head.getBoundingClientRect();
      if (t.bottom <= a.top + 2) return;
      var y0 = (t.top - a.top) / a.height, y1 = (t.bottom - a.top) / a.height, edge = 1;
      BOOK_EDGE.forEach(function (b, i) {
        var next = i + 1 < BOOK_EDGE.length ? BOOK_EDGE[i + 1][0] : 1;
        if (y1 > b[0] && y0 < next) edge = Math.min(edge, b[1]);
      });
      row.style.marginRight = Math.max(0, Math.ceil(right - (a.left + edge * a.width) + 8)) + "px";
    });
    return !rows.some(function (row) { var n = row.querySelector(".folder__name"); return n && n.scrollWidth > n.clientWidth + 1; });
  }
  var fitQueued = false;
  function queueFit() { if (fitQueued) return; fitQueued = true; requestAnimationFrame(function () { fitQueued = false; fitBooks(); }); }
  window.addEventListener("resize", queueFit);
  var booksArt = document.querySelector(".notes__books");
  if (booksArt && !booksArt.complete) booksArt.addEventListener("load", queueFit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueFit);

  foldersEl.addEventListener("click", function (e) {
    var t;
    if ((t = e.target.closest("[data-cancel-folder]"))) {
      addingFolder = false;
      renderNotes("#folder-add");
    } else if ((t = e.target.closest("[data-remove-folder]"))) {
      var fid = t.dataset.removeFolder, i = FOLDERS.findIndex(function (f) { return f.id === fid; });
      if (i < 0) return;
      var count = (notes[fid] || []).length;
      var msg = 'Remove the folder "' + FOLDERS[i].name + '"?' + (count ? " Its " + count + (count === 1 ? " note" : " notes") + " will be deleted too." : "") + " This cannot be undone.";
      if (!window.confirm(msg)) return;
      FOLDERS.splice(i, 1);
      delete notes[fid]; delete openFolders[fid];
      if (editing && editing.folder === fid) editing = null;
      saveFolders(); saveNotes();
      var next = FOLDERS[i] || FOLDERS[i - 1];
      renderNotes(next ? '[data-folder="' + next.id + '"]' : "#folder-add");
    } else if ((t = e.target.closest("[data-folder]"))) {
      var id = t.dataset.folder;
      openFolders[id] = !openFolders[id];
      if (!openFolders[id] && editing && editing.folder === id) editing = null;
      renderNotes('[data-folder="' + id + '"]');
    } else if ((t = e.target.closest("[data-new]"))) {
      editing = { folder: t.dataset.new, id: null };
      renderNotes();
    } else if ((t = e.target.closest("[data-note]"))) {
      editing = { folder: t.dataset.in, id: t.dataset.note };
      renderNotes();
    }
  });

  renderNotes();

})();
