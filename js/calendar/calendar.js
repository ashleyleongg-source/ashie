/*
 * Komorebi — Calendar page (calendar.html)
 * ------------------------------------------------------------------
 * One illustrated month at a time. Each calendar month has its own
 * watercolour, palette and torn-paper card (THEMES), reused every year;
 * the grid itself is built for the real month and year (Sunday first,
 * four to six weeks).
 *
 *   ?month=YYYY-MM              show that month
 *   ?date=YYYY-MM-DD            select that day (and show its month)
 *   (nothing)                   this month, with today selected
 *
 * Choosing a day opens its agenda: events (add, edit, delete) and the day's
 * tasks, the same tasks as the dashboard checklist. The card holds the
 * month's notes. Data: js/calendar/store.js.
 */
(function () {
  "use strict";
  var CS = window.KomorebiCalendarStore;
  var ART = "assets/img/calendar/";

  /* ---------- one theme per calendar month ----------
     Every month has its card at the top left and the grid to its right.
     gridRight (mockup units, 1536 × 1024) widens the grid's right margin
     for the months with large art on the right (February's lilies, April's
     wisteria, June's shell, August's morning glories) so more of it stays in
     view. lowerArtScale draws the lower-left art smaller: December's sleeping
     puppy, so it fits beside a grid the same size as the other months'. */
  var THEMES = [
    { key: "jan", name: "slate-blue fish and plum blossom", card: "pin",   ink: "#3d5673", accent: "#6d88a8", soft: "#e4ebf3" },
    { key: "feb", name: "pink lilies",                      card: "lily",  ink: "#7a4a5f", accent: "#b97b8f", soft: "#f6e4e9", gridRight: 300 },
    { key: "mar", name: "waterfall and sleeping white cat", card: "frame", ink: "#3e5a40", accent: "#7f9a72", soft: "#e6eedf" },
    { key: "apr", name: "wisteria, wind chime and violets", card: "pin",   ink: "#564a7e", accent: "#8f82b8", soft: "#ebe7f5", gridRight: 300 },
    { key: "may", name: "yellow tulips",                    card: "stars", ink: "#755f2a", accent: "#b99d53", soft: "#f4edd8" },
    { key: "jun", name: "scallop shell and starfish",       card: "pin",   ink: "#2e5859", accent: "#6c9a98", soft: "#e0edeb", gridRight: 300 },
    { key: "jul", name: "koi and lotus",                    card: "stars", ink: "#8f4f2e", accent: "#c78962", soft: "#f6e6da" },
    { key: "aug", name: "morning glories",                  card: "frame", ink: "#3b4579", accent: "#7c86bf", soft: "#e6e8f5", gridRight: 300 },
    { key: "sep", name: "fawn in a scarf and ginkgo",       card: "frame", ink: "#59632f", accent: "#a2a75e", soft: "#eef0dc" },
    { key: "oct", name: "puppy in a sweater and lantern",   card: "stars", ink: "#784830", accent: "#bf8059", soft: "#f5e6da" },
    { key: "nov", name: "teddy bear and winter berries",    card: "stars", ink: "#5e4255", accent: "#9e7890", soft: "#f2e6ec" },
    { key: "dec", name: "sleeping puppy and rose ornaments", card: "lily", ink: "#8a4858", accent: "#c07f8c", soft: "#f8e4e7", lowerArtScale: 0.66 }
  ];
  // The writing area on each card, as insets of the card image (top right bottom left),
  // clear of its flowers, stars, clips and pins.
  var CARDS = {
    lily:  { w: 560, h: 409, inset: [46, 8, 14, 9] },
    pin:   { w: 560, h: 406, inset: [36, 7, 12, 8] },
    stars: { w: 560, h: 404, inset: [30, 16, 18, 8] },
    frame: { w: 560, h: 409, inset: [28, 12, 13, 19] }
  };
  var GAP_BELOW = 110;

  /* ---------- helpers ---------- */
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
  function icon(name) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "icon"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("focusable", "false");
    var use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#i-" + name); svg.appendChild(use);
    return svg;
  }
  var key = CS.dateKey, parse = CS.parseKey;
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function addMonthsClamped(d, n) {
    var last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
    return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
  }

  var fmt = {
    month: new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }),
    long: new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    time: new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" })
  };
  function timeLabel(hhmm) { var p = hhmm.split(":"); return fmt.time.format(new Date(2000, 0, 1, +p[0], +p[1])); }
  function whenLabel(e) {
    if (e.allDay) return "All day";
    return timeLabel(e.start) + (e.end ? " – " + timeLabel(e.end) : "");
  }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }

  /* ---------- state from the address ---------- */
  var today = parse(CS.todayKey());
  var params = new URLSearchParams(location.search);
  var view, selected = null;
  (function () {
    var d = params.get("date"), m = params.get("month");
    if (CS.isDateKey(d)) { selected = parse(d); view = new Date(selected.getFullYear(), selected.getMonth(), 1); }
    if (CS.isMonthKey(m)) {
      view = parse(m);
      if (selected && (selected.getFullYear() !== view.getFullYear() || selected.getMonth() !== view.getMonth())) selected = null;
    }
    if (!view) { view = new Date(today.getFullYear(), today.getMonth(), 1); selected = new Date(today); }
  })();

  function inView(d) { return !!d && d.getFullYear() === view.getFullYear() && d.getMonth() === view.getMonth(); }
  function syncAddress() {
    var q = "?month=" + CS.monthKey(view.getFullYear(), view.getMonth());
    if (inView(selected)) q += "&date=" + key(selected);
    history.replaceState(null, "", location.pathname + q + location.hash);
  }

  /* ---------- theme ---------- */
  var win = document.querySelector(".cal-window");
  var cardArt = $("cal-card-art"), notes = $("cal-notes");
  function applyTheme(t) {
    var c = CARDS[t.card];
    // absolute, because a relative url() in a custom property would resolve against css/
    win.style.setProperty("--cal-bg", 'url("' + new URL(ART + t.key + ".jpg", location.href).href + '")');
    win.style.setProperty("--cal-ink", t.ink);
    win.style.setProperty("--cal-accent", t.accent);
    win.style.setProperty("--cal-soft", t.soft);
    win.style.setProperty("--card-ratio", c.w + " / " + c.h);
    ["--card-t", "--card-r", "--card-b", "--card-l"].forEach(function (p, i) { win.style.setProperty(p, c.inset[i] + "%"); });
    win.setAttribute("data-month", t.key);
    win.setAttribute("data-card", t.card);
    if (cardArt.getAttribute("src") !== ART + "card-" + t.card + ".png") {
      cardArt.src = ART + "card-" + t.card + ".png"; cardArt.width = c.w; cardArt.height = c.h;
    }
  }
  // warm the cache for the neighbouring months' watercolours
  function preload(y, m) {
    [-1, 1].forEach(function (d) { var t = THEMES[(m + d + 12) % 12]; (new Image()).src = ART + t.key + ".jpg"; });
  }

  /* ---------- the month grid ---------- */
  var daysEl = $("cal-days"), titleEl = $("cal-title");
  var narrow = window.matchMedia("(max-width: 899px)");

  // How many event lines fit in a day under its date, from the grid's
  // height on screen. Each line is one event label or "+N more".
  function eventLines(rows) {
    if (narrow.matches) return 1;
    var probe = document.createElement("span");
    probe.className = "cal-chip"; probe.textContent = "x"; probe.style.cssText = "position:absolute;visibility:hidden";
    daysEl.appendChild(probe);
    var line = probe.getBoundingClientRect().height + 3, u = parseFloat(getComputedStyle(probe).paddingLeft) / 5 || 1;
    probe.remove();
    var rowH = daysEl.getBoundingClientRect().height / rows;
    var top = Math.max(22, 32 * u) + 11 * u;
    return Math.max(1, Math.floor((rowH - top) / line));
  }

  function render(focusSelected) {
    // a re-render (another tab saved, the page became visible) keeps keyboard focus in the grid
    if (daysEl.contains(document.activeElement) && document.activeElement !== daysEl) focusSelected = true;
    var y = view.getFullYear(), m = view.getMonth(), t = THEMES[m];
    applyTheme(t);
    titleEl.textContent = fmt.month.format(view);
    document.title = fmt.month.format(view) + " · Calendar · Komorebi";
    notes.setAttribute("aria-label", fmt.month.format(view) + " monthly notes");
    var mk = CS.monthKey(y, m);
    if (notes.dataset.month !== mk) { notes.value = CS.getNote(mk); notes.dataset.month = mk; }

    var offset = new Date(y, m, 1).getDay(), count = new Date(y, m + 1, 0).getDate();
    var rows = Math.ceil((offset + count) / 7);
    win.style.setProperty("--rows", rows);
    win.style.setProperty("--gb", t.gapBelow || GAP_BELOW);
    if (t.lowerArtScale) win.style.setProperty("--lower-art", t.lowerArtScale); else win.style.removeProperty("--lower-art");
    if (t.gridRight) win.style.setProperty("--gr-month", t.gridRight); else win.style.removeProperty("--gr-month");
    var lines = eventLines(rows);

    var evs = CS.eventsByDay(y, m), tasks = CS.allTasks();
    var tabDay = inView(selected) ? selected.getDate() : inView(today) ? today.getDate() : 1;
    daysEl.textContent = "";
    for (var i = 0; i < rows * 7; i++) {
      var n = i - offset + 1;
      if (n < 1 || n > count) { daysEl.appendChild(el("span", { class: "cal-day cal-day--blank", "aria-hidden": "true" })); continue; }
      var d = new Date(y, m, n), k = key(d);
      var de = evs[k] || [], dt = Array.isArray(tasks[k]) ? tasks[k].filter(Boolean) : [];
      var done = dt.filter(function (x) { return x.done; }).length;
      var isToday = k === key(today), isSel = !!selected && k === key(selected);

      var label = fmt.long.format(d) + (isToday ? ", today" : "") +
        (de.length ? ", " + plural(de.length, "event", "events") : "") +
        (dt.length ? ", " + plural(dt.length, "task", "tasks") + (done ? " (" + done + " done)" : "") : "");

      var top = el("span", { class: "cal-day__top" }, [
        el("span", { class: "cal-day__num", text: String(n) }),
        dt.length ? el("span", { class: "cal-day__tasks" + (done === dt.length ? " is-done" : ""), text: done + "/" + dt.length, title: plural(dt.length, "task", "tasks") }) : null
      ]);
      var chips = el("span", { class: "cal-day__chips" });
      var show = de.length > lines ? lines - 1 : de.length;
      de.slice(0, show).forEach(function (e) {
        chips.appendChild(el("span", { class: "cal-chip" + (e.allDay ? " cal-chip--allday" : "") }, [
          e.allDay ? null : el("span", { class: "cal-chip__time", text: timeLabel(e.start) + " " }),
          e.title
        ]));
      });
      if (de.length > show) chips.appendChild(el("span", { class: "cal-more", text: (show ? "+" + (de.length - show) + " more" : plural(de.length, "event", "events")) }));
      var dots = de.length || dt.length ? el("span", { class: "cal-day__dots" }, [
        de.length ? el("span", { class: "cal-dot", text: String(de.length) }) : null,
        dt.length ? el("span", { class: "cal-dot cal-dot--task" + (done === dt.length ? " is-done" : ""), text: done + "/" + dt.length }) : null
      ]) : null;

      daysEl.appendChild(el("button", {
        type: "button",
        class: "cal-day" + (isToday ? " is-today" : "") + (isSel ? " is-selected" : "") + (de.length ? " has-events" : ""),
        "data-date": k,
        "aria-label": label,
        "aria-pressed": isSel ? "true" : "false",
        "aria-current": isToday ? "date" : null,
        "aria-haspopup": "dialog",
        tabindex: n === tabDay ? "0" : "-1"
      }, [top, chips, dots]));
    }
    syncAddress();
    preload(y, m);
    if (focusSelected) { var f = daysEl.querySelector('[tabindex="0"]'); if (f) f.focus(); }
  }

  function go(d, focus) {
    selected = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    if (!inView(selected)) view = new Date(selected.getFullYear(), selected.getMonth(), 1);
    render(focus);
  }
  function shiftMonth(n) {
    view = new Date(view.getFullYear(), view.getMonth() + n, 1);
    render(false);
  }

  $("cal-prev").addEventListener("click", function () { shiftMonth(-1); });
  $("cal-next").addEventListener("click", function () { shiftMonth(1); });
  $("cal-today").addEventListener("click", function () { today = parse(CS.todayKey()); go(today, true); });

  daysEl.addEventListener("click", function (e) {
    var b = e.target.closest(".cal-day[data-date]");
    if (!b) return;
    go(parse(b.dataset.date), true);
    openAgenda();
  });
  daysEl.addEventListener("keydown", function (e) {
    var b = e.target.closest(".cal-day[data-date]");
    if (!b) return;
    var d = parse(b.dataset.date);
    var moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in moves) d = addDays(d, moves[e.key]);
    else if (e.key === "PageUp") d = addMonthsClamped(d, e.shiftKey ? -12 : -1);
    else if (e.key === "PageDown") d = addMonthsClamped(d, e.shiftKey ? 12 : 1);
    else if (e.key === "Home") d = addDays(d, -d.getDay());
    else if (e.key === "End") d = addDays(d, 6 - d.getDay());
    else return; // Enter and Space click the button, which opens the agenda
    e.preventDefault();
    go(d, true);
  });

  /* ---------- monthly notes ---------- */
  notes.addEventListener("input", function () { CS.setNote(notes.dataset.month, notes.value); });

  /* ---------- agenda dialog ---------- */
  var dlg = $("agenda"), agendaView = $("agenda-view"), form = $("event-form");
  var eventList = $("event-list"), taskList = $("task-list"), taskForm = $("task-form"), taskInput = $("task-input");
  var editingId = null, returnFocus = null;

  function openAgenda() {
    if (!selected) return;
    showAgendaView();
    renderAgenda();
    if (!dlg.open) dlg.showModal();
    $("add-event").focus();
  }
  function renderAgenda(focusSel) {
    var k = key(selected);
    $("agenda-title").textContent = fmt.long.format(selected) + (k === key(today) ? " · Today" : "");
    taskInput.setAttribute("aria-label", "New task for " + fmt.long.format(selected));

    var evs = CS.eventsFor(k);
    eventList.textContent = "";
    if (!evs.length) eventList.appendChild(el("li", { class: "cal-empty", text: "No events yet." }));
    evs.forEach(function (e) {
      eventList.appendChild(el("li", { class: "cal-event" }, [
        el("p", { class: "cal-event__when", text: whenLabel(e) }),
        el("div", { class: "cal-event__body" }, [
          el("p", { class: "cal-event__title", text: e.title }),
          e.location ? el("p", { class: "cal-event__loc" }, [el("span", { class: "visually-hidden", text: "Location: " }), e.location]) : null,
          e.details ? el("p", { class: "cal-event__details", text: e.details }) : null
        ]),
        el("div", { class: "cal-event__actions" }, [
          el("button", { type: "button", class: "cal-btn cal-btn--small", "data-edit": e.id, "aria-label": "Edit " + e.title, text: "Edit" }),
          el("button", { type: "button", class: "cal-btn cal-btn--small cal-btn--danger", "data-delete": e.id, "aria-label": "Delete " + e.title, text: "Delete" })
        ])
      ]));
    });

    var ts = CS.tasksFor(k), done = ts.filter(function (t) { return t.done; }).length;
    $("tasks-count").textContent = ts.length ? done + " of " + ts.length + " done" : "";
    taskList.textContent = "";
    if (!ts.length) taskList.appendChild(el("li", { class: "cal-empty", text: "Nothing planned yet." }));
    ts.forEach(function (t) {
      taskList.appendChild(el("li", { class: "cal-task" + (t.done ? " is-done" : "") }, [
        el("label", {}, [el("input", { type: "checkbox", "data-id": t.id, checked: !!t.done }), el("span", { class: "cal-task__text", text: t.text })]),
        el("button", { type: "button", class: "cal-iconbtn cal-iconbtn--small", "data-remove": t.id, "aria-label": "Remove task: " + t.text }, [icon("x")])
      ]));
    });
    if (focusSel) { var f = dlg.querySelector(focusSel); if (f) f.focus(); }
  }
  function refreshAll(focusSel) { render(false); if (dlg.open) renderAgenda(focusSel); }

  $("agenda-close").addEventListener("click", function () { dlg.close(); });
  dlg.addEventListener("click", function (e) {
    if (e.target !== dlg) return; // a click on the backdrop closes it
    var r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
  });
  dlg.addEventListener("cancel", function (e) {
    if (!form.hidden) { e.preventDefault(); closeForm(); } // Escape leaves the form first
  });
  dlg.addEventListener("close", function () {
    render(false);
    var f = daysEl.querySelector(".cal-day.is-selected") || daysEl.querySelector('[tabindex="0"]');
    if (f) f.focus();
  });

  // tasks
  taskList.addEventListener("change", function (e) {
    if (!e.target.matches('input[type="checkbox"]')) return;
    CS.setTaskDone(key(selected), e.target.dataset.id, e.target.checked);
    refreshAll('input[data-id="' + e.target.dataset.id + '"]');
  });
  taskList.addEventListener("click", function (e) {
    var b = e.target.closest("[data-remove]");
    if (!b) return;
    var k = key(selected), list = CS.tasksFor(k);
    var i = list.findIndex(function (t) { return t.id === b.dataset.remove; });
    CS.removeTask(k, b.dataset.remove);
    var next = list[i + 1] || list[i - 1];
    refreshAll(next ? '[data-remove="' + next.id + '"]' : "#task-input");
  });
  taskForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!taskInput.value.trim()) { taskInput.focus(); return; }
    CS.addTask(key(selected), taskInput.value);
    taskInput.value = "";
    refreshAll("#task-input");
  });

  // events
  eventList.addEventListener("click", function (e) {
    var ed = e.target.closest("[data-edit]"), del = e.target.closest("[data-delete]");
    if (ed) openForm(ed.dataset.edit, ed);
    if (del) {
      var ev = CS.getEvent(del.dataset.delete);
      if (ev && window.confirm("Delete “" + ev.title + "”? This can’t be undone.")) {
        CS.removeEvent(ev.id);
        refreshAll("#add-event");
      }
    }
  });
  $("add-event").addEventListener("click", function (e) { openForm(null, e.currentTarget); });

  var F = {
    title: $("ev-title"), date: $("ev-date"), allDay: $("ev-allday"), start: $("ev-start"),
    end: $("ev-end"), location: $("ev-location"), details: $("ev-details")
  };
  function showAgendaView() { form.hidden = true; agendaView.hidden = false; }
  function clearErrors() {
    ["title", "date", "start", "end"].forEach(function (f) { F[f].removeAttribute("aria-invalid"); $("ev-" + f + "-err").textContent = ""; });
    $("form-error").hidden = true; $("form-error").textContent = "";
  }
  function syncAllDay() {
    var on = F.allDay.checked;
    $("ev-times").hidden = on;
    F.start.disabled = on; F.end.disabled = on;
  }
  function openForm(id, opener) {
    var e = id ? CS.getEvent(id) : null;
    editingId = e ? e.id : null;
    returnFocus = opener || null;
    clearErrors();
    $("form-title").textContent = e ? "Edit event" : "New event";
    $("ev-save").textContent = e ? "Save changes" : "Save event";
    $("ev-delete").hidden = !e;
    F.title.value = e ? e.title : "";
    F.date.value = e ? e.date : key(selected);
    F.allDay.checked = e ? e.allDay : false;
    F.start.value = e && !e.allDay ? e.start : "";
    F.end.value = e && !e.allDay ? e.end : "";
    F.location.value = e ? e.location : "";
    F.details.value = e ? e.details : "";
    syncAllDay();
    agendaView.hidden = true; form.hidden = false;
    F.title.focus();
  }
  function closeForm(focusSel) {
    showAgendaView();
    renderAgenda(focusSel);
    if (!focusSel) {
      var back = returnFocus && returnFocus.isConnected ? returnFocus : $("add-event");
      back.focus();
    }
  }
  F.allDay.addEventListener("change", syncAllDay);
  $("ev-cancel").addEventListener("click", function () { closeForm(); });
  $("ev-delete").addEventListener("click", function () {
    var ev = editingId && CS.getEvent(editingId);
    if (ev && window.confirm("Delete “" + ev.title + "”? This can’t be undone.")) {
      CS.removeEvent(ev.id); editingId = null;
      render(false); closeForm("#add-event");
    }
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    clearErrors();
    var res = CS.saveEvent({
      title: F.title.value, date: F.date.value, allDay: F.allDay.checked, start: F.start.value,
      end: F.end.value, location: F.location.value, details: F.details.value
    }, editingId);
    if (!res.ok) {
      var first = null;
      Object.keys(res.errors).forEach(function (f) {
        if (f === "form") { $("form-error").textContent = res.errors.form; $("form-error").hidden = false; return; }
        F[f].setAttribute("aria-invalid", "true");
        $("ev-" + f + "-err").textContent = res.errors[f];
        first = first || F[f];
      });
      if (first) first.focus();
      return;
    }
    // show the day the event now belongs to
    selected = parse(res.event.date);
    if (!inView(selected)) view = new Date(selected.getFullYear(), selected.getMonth(), 1);
    render(false);
    closeForm('[data-edit="' + res.event.id + '"]');
  });

  /* ---------- keep up with other pages and tabs ---------- */
  function refresh() {
    var t = parse(CS.todayKey());
    if (key(t) !== key(today)) today = t;
    if (notes !== document.activeElement) { notes.dataset.month = ""; }
    refreshAll();
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") refresh(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) refresh(); });
  window.addEventListener("storage", function (e) { if (!e.key || e.key.indexOf("komorebi.") === 0) refresh(); });
  narrow.addEventListener && narrow.addEventListener("change", function () { render(false); });
  var resizeTimer;
  window.addEventListener("resize", function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(function () { render(false); }, 150); });

  CS.seedIfEmpty();
  render(false);
})();
