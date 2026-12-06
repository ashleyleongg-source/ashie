/* =====================================================================
   Komorebi — app logic (plain JS, no build step)
   Tasks and notes are stored in this browser's localStorage.
   ===================================================================== */
(function () {
  "use strict";

  var NOTES_KEY = "komorebi.notes.v1";   // { folderId: [{id, title, body, updated}] }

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
     1. Calendar + checklist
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

  var monthFmt = new Intl.DateTimeFormat(undefined, { month: "short", year: "numeric" });
  var longFmt = new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  var shortFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });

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
    var offset = new Date(y, m, 1).getDay();
    var count = new Date(y, m + 1, 0).getDate();
    var total = Math.ceil((offset + count) / 7) * 7;

    var selInView = selected.getFullYear() === y && selected.getMonth() === m;
    var todayInView = today.getFullYear() === y && today.getMonth() === m;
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
    else if (e.key === "Home") d.setDate(d.getDate() - d.getDay());
    else if (e.key === "End") d.setDate(d.getDate() + (6 - d.getDay()));
    else return;
    e.preventDefault();
    selectDate(d, true);
  });

  /* checklist */
  var listEl = $("#task-list");
  var titleEl = $("#tasks-title");
  var form = $("#task-form");
  var input = $("#task-input");

  function renderTasks(focusSel) {
    var isToday = sameDay(selected, today);
    titleEl.textContent = "";
    titleEl.appendChild(document.createTextNode(isToday ? "Today " : shortFmt.format(selected) + " "));
    titleEl.appendChild(el("span", { "aria-hidden": "true", text: "♡" }));
    input.setAttribute("aria-label", "New task for " + longFmt.format(selected));

    listEl.textContent = "";
    var items = tasksFor(selected);
    if (!items.length) {
      listEl.appendChild(el("li", { class: "checklist__empty", text: "Nothing planned yet." }));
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
    // The preview shows the current Singapore and Global leads from
    // js/daily-edit/editions.js and links to the full pages in daily-edit/.
    var DE = window.KomorebiDailyEdit, all = window.DAILY_EDIT_EDITIONS || [];
    var cols = $("#paper-columns");
    if (!DE || !cols) return;
    var todayKey = DE.editionDate(new Date());
    var art = { singapore: "assets/img/singapore-parliament.png", global: "assets/img/globe.png" };
    var picks = DE.CONFIG.sections.map(function (k) {
      var ed = DE.latestOnOrBefore(all, todayKey, k);
      return { key: k, ed: ed, sample: false };
    });
    var sample = DE.samples(all)[0];
    if (!picks.some(function (p) { return p.ed; }) && sample) picks.forEach(function (p) { p.ed = sample; p.sample = true; });
    picks = picks.filter(function (p) { return p.ed && p.ed.sections[p.key]; });

    var newest = picks.filter(function (p) { return !p.sample; }).map(function (p) { return p.ed.date; }).sort().pop();
    var dateEl = $("#paper-date"), labelEl = $("#paper-label");
    if (newest) {
      dateEl.setAttribute("datetime", newest);
      dateEl.textContent = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(new Date(newest + "T00:00:00Z"));
      labelEl.textContent = newest === todayKey ? "" : "Latest edition";
    } else {
      dateEl.removeAttribute("datetime"); dateEl.textContent = "";
      labelEl.textContent = sample ? sample.label || "Sample edition" : "No edition yet";
    }
    labelEl.hidden = !labelEl.textContent;
    $("#paper-tagline").textContent = ["ideas", "context", "a wider view"].join("  ·  ");

    cols.textContent = "";
    picks.forEach(function (p, i) {
      var lead = p.ed.sections[p.key].lead;
      var href = "daily-edit/" + p.key + ".html" + (p.sample ? "?sample=1" : "");
      var img = el("img", { class: "cutout story__img", src: art[p.key], alt: "", "aria-hidden": "true" });
      img.addEventListener("error", function () { markMissing(img); }, { once: true });
      cols.appendChild(el("article", { class: "story", "aria-labelledby": "story-h-" + i }, [
        el("div", { class: "story__text" }, [
          el("p", { class: "story__section", text: DE.CONFIG.names[p.key] + " News & Politics" }),
          el("h3", { class: "story__headline", id: "story-h-" + i }, [el("a", { class: "story__link", href: href, text: lead.headline })]),
          el("p", { class: "story__summary", text: lead.standfirst }),
          el("div", { class: "story__actions" }, [
            el("a", { class: "text-btn story__more", href: href, text: "Read the " + DE.CONFIG.names[p.key] + " edition →" })
          ])
        ]),
        el("div", { class: "story__art" }, [img])
      ]));
    });
  }
  window.renderDailyEdit = renderDailyEdit; // call again after loading a new edition
  renderDailyEdit();

  /* =====================================================================
     4. Study Notes
     ===================================================================== */
  var notes = store.get(NOTES_KEY, {});
  var openFolders = {};
  var editing = null; // { folder, id|null }
  var foldersEl = $("#folders");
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
    FOLDERS.forEach(function (folder) {
      var list = notes[folder.id] || [];
      var open = !!openFolders[folder.id];
      var bodyId = "folder-" + folder.id;
      var toggle = el("button", { type: "button", class: "folder__toggle", "aria-expanded": String(open), "aria-controls": bodyId, "data-folder": folder.id }, [
        el("img", { class: "pic folder__icon", src: "assets/img/icon-folder.png", alt: "", "aria-hidden": "true" }),
        el("span", { class: "folder__caret", "aria-hidden": "true", text: "▶" }),
        el("span", { class: "folder__name", text: folder.name }),
        el("span", { class: "folder__count", text: list.length ? list.length + (list.length === 1 ? " note" : " notes") : "" })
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
      foldersEl.appendChild(el("li", { class: "folder" }, [toggle, body]));
    });
    if (focusSel) { var f = foldersEl.querySelector(focusSel); if (f) f.focus(); }
    else if (editing) { var t = foldersEl.querySelector(".note-editor input"); if (t) t.focus(); }
  }

  foldersEl.addEventListener("click", function (e) {
    var t;
    if ((t = e.target.closest("[data-folder]"))) {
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

  /* =====================================================================
     Settings dialog (opened from the toolbar's "settings" link)
     ===================================================================== */
  var settings = $("#settings");
  var settingsLink = document.querySelector('.nav-links a[href="#settings"]');
  if (settings && settingsLink && typeof settings.showModal === "function") {
    settingsLink.setAttribute("aria-haspopup", "dialog");
    settingsLink.addEventListener("click", function (e) {
      e.preventDefault();
      settings.showModal();
    });
    settings.addEventListener("click", function (e) {
      if (e.target === settings) settings.close(); // click on the backdrop
    });
    settings.addEventListener("close", function () { settingsLink.focus(); });
  }
})();
