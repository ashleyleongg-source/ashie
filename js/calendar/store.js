/*
 * Komorebi — calendar data, shared by the dashboard widget (index.html)
 * and the full Calendar page (calendar.html).
 * ------------------------------------------------------------------
 * Everything lives in this browser's localStorage under three keys:
 *
 *   komorebi.tasks.v1        daily tasks, the dashboard checklist's own key
 *                            { "YYYY-MM-DD": [{ id, text, done }] }
 *   komorebi.events.v1       events, by id
 *                            { "<id>": { id, date, title, allDay, start, end,
 *                                        location, details, created, updated } }
 *   komorebi.monthNotes.v1   monthly notes, one text per month
 *                            { "YYYY-MM": "text" }
 *
 * Dates are local date keys (YYYY-MM-DD) in the browser's own time zone:
 * the site has no time-zone setting. Times are "HH:MM" on that day.
 * Every call reads storage afresh, so two pages or tabs never work from a
 * stale copy.
 */
(function () {
  "use strict";

  var KEYS = { tasks: "komorebi.tasks.v1", events: "komorebi.events.v1", notes: "komorebi.monthNotes.v1" };
  var DEFAULT_TASKS = ["study (2h)", "gym / walk", "update budget", "solve a puzzle", "read"];
  var LIMITS = { title: 120, location: 120, details: 1000, task: 80, note: 4000 };

  function read(key, fallback) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; } // storage full or blocked
  }
  function isObj(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- dates ---------- */
  function pad(n) { return String(n).padStart(2, "0"); }
  function dateKey(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function monthKey(y, m) { return y + "-" + pad(m + 1); }  // m is 0-based
  function isDateKey(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var d = parseKey(s);
    return dateKey(d) === s;
  }
  function isMonthKey(s) { return typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s); }
  function parseKey(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +(p[2] || 1)); }
  function isTime(s) { return typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s); }
  function todayKey() { return dateKey(new Date()); }

  /* ---------- tasks (the dashboard checklist's data) ---------- */
  // Bring every stored task into { id, text, done } without losing any:
  // plain strings become unticked tasks, missing ids are added and "done"
  // becomes true/false. Days whose key isn't a date are left exactly as
  // they are. Running it again changes nothing.
  function migrate() {
    var all = read(KEYS.tasks, null);
    if (!isObj(all)) return false;
    var changed = false;
    Object.keys(all).forEach(function (k) {
      var list = all[k];
      if (!isDateKey(k) || !Array.isArray(list)) return;
      all[k] = list.map(function (t) {
        if (typeof t === "string") { changed = true; return { id: uid(), text: t, done: false }; }
        if (!isObj(t)) return t;
        var out = t;
        if (typeof t.id !== "string" || !t.id) { out = Object.assign({}, out, { id: uid() }); changed = true; }
        if (typeof t.text !== "string") { out = Object.assign({}, out, { text: String(t.text == null ? "" : t.text) }); changed = true; }
        if (typeof t.done !== "boolean") { out = Object.assign({}, out, { done: !!t.done }); changed = true; }
        return out;
      });
    });
    if (changed) write(KEYS.tasks, all);
    return changed;
  }

  // First visit only: a few example tasks for today, as the dashboard always had.
  function seedIfEmpty() {
    if (read(KEYS.tasks, null) !== null) return;
    var o = {};
    o[todayKey()] = DEFAULT_TASKS.map(function (t) { return { id: uid(), text: t, done: false }; });
    write(KEYS.tasks, o);
  }

  function allTasks() { var a = read(KEYS.tasks, {}); return isObj(a) ? a : {}; }
  function tasksFor(key) {
    var list = allTasks()[key];
    return Array.isArray(list) ? list.filter(isObj) : [];
  }
  function addTask(key, text) {
    text = String(text || "").trim().slice(0, LIMITS.task);
    if (!text || !isDateKey(key)) return null;
    var all = allTasks(), t = { id: uid(), text: text, done: false };
    (all[key] = Array.isArray(all[key]) ? all[key] : []).push(t);
    write(KEYS.tasks, all);
    return t;
  }
  function setTaskDone(key, id, done) {
    var all = allTasks(), t = (all[key] || []).find(function (x) { return x && x.id === id; });
    if (!t) return false;
    t.done = !!done;
    return write(KEYS.tasks, all);
  }
  function removeTask(key, id) {
    var all = allTasks(), list = all[key] || [];
    var i = list.findIndex(function (x) { return x && x.id === id; });
    if (i < 0) return false;
    list.splice(i, 1);
    if (!list.length) delete all[key];
    return write(KEYS.tasks, all);
  }

  /* ---------- events ---------- */
  function allEvents() { var a = read(KEYS.events, {}); return isObj(a) ? a : {}; }
  function eventOrder(a, b) {
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    if (!a.allDay && a.start !== b.start) return a.start < b.start ? -1 : 1;
    if ((a.end || "") !== (b.end || "")) return (a.end || "") < (b.end || "") ? -1 : 1;
    return a.title.localeCompare(b.title);
  }
  function eventsFor(key) {
    var all = allEvents();
    return Object.keys(all).map(function (id) { return all[id]; })
      .filter(function (e) { return isObj(e) && e.date === key; })
      .sort(eventOrder);
  }
  // { "YYYY-MM-DD": [events sorted] } for one month
  function eventsByDay(y, m) {
    var prefix = monthKey(y, m) + "-", all = allEvents(), out = {};
    Object.keys(all).forEach(function (id) {
      var e = all[id];
      if (isObj(e) && typeof e.date === "string" && e.date.indexOf(prefix) === 0) (out[e.date] = out[e.date] || []).push(e);
    });
    Object.keys(out).forEach(function (k) { out[k].sort(eventOrder); });
    return out;
  }
  function getEvent(id) { var e = allEvents()[id]; return isObj(e) ? e : null; }

  // Check a form's values. Returns { ok, errors: { field: message }, event }.
  function validateEvent(input) {
    var errors = {};
    var title = String(input.title || "").trim();
    var date = String(input.date || "");
    var allDay = !!input.allDay;
    var start = allDay ? "" : String(input.start || "");
    var end = allDay ? "" : String(input.end || "");
    if (!title) errors.title = "Give the event a title.";
    else if (title.length > LIMITS.title) errors.title = "Keep the title under " + LIMITS.title + " characters.";
    if (!isDateKey(date)) errors.date = "Choose a date.";
    if (!allDay) {
      if (!isTime(start)) errors.start = "Choose a start time, or tick All day.";
      if (end && !isTime(end)) errors.end = "Choose a valid end time, or leave it empty.";
      else if (end && isTime(start) && end <= start) errors.end = "The end time must be after the start time.";
    }
    var location = String(input.location || "").trim().slice(0, LIMITS.location);
    var details = String(input.details || "").trim().slice(0, LIMITS.details);
    var ok = !Object.keys(errors).length;
    return { ok: ok, errors: errors, event: ok ? { title: title, date: date, allDay: allDay, start: start, end: end, location: location, details: details } : null };
  }
  function saveEvent(input, id) {
    var v = validateEvent(input);
    if (!v.ok) return v;
    var all = allEvents(), now = new Date().toISOString(), old = id && isObj(all[id]) ? all[id] : null;
    var e = Object.assign({ id: old ? old.id : "ev-" + uid(), created: old ? old.created : now }, v.event, { updated: now });
    all[e.id] = e;
    if (!write(KEYS.events, all)) return { ok: false, errors: { form: "This browser couldn’t save the event (storage is full or blocked)." } };
    return { ok: true, errors: {}, event: e };
  }
  function removeEvent(id) {
    var all = allEvents();
    if (!all[id]) return false;
    delete all[id];
    return write(KEYS.events, all);
  }

  /* ---------- monthly notes ---------- */
  function allNotes() { var a = read(KEYS.notes, {}); return isObj(a) ? a : {}; }
  function getNote(mk) { var n = allNotes()[mk]; return typeof n === "string" ? n : ""; }
  function setNote(mk, text) {
    if (!isMonthKey(mk)) return false;
    var all = allNotes();
    text = String(text || "").slice(0, LIMITS.note);
    if (text.trim()) all[mk] = text; else delete all[mk];
    return write(KEYS.notes, all);
  }

  window.KomorebiCalendarStore = {
    KEYS: KEYS, LIMITS: LIMITS,
    dateKey: dateKey, monthKey: monthKey, parseKey: parseKey, isDateKey: isDateKey, isMonthKey: isMonthKey, isTime: isTime, todayKey: todayKey,
    migrate: migrate, seedIfEmpty: seedIfEmpty,
    allTasks: allTasks, tasksFor: tasksFor, addTask: addTask, setTaskDone: setTaskDone, removeTask: removeTask,
    allEvents: allEvents, eventsFor: eventsFor, eventsByDay: eventsByDay, getEvent: getEvent,
    validateEvent: validateEvent, saveEvent: saveEvent, removeEvent: removeEvent, eventOrder: eventOrder,
    getNote: getNote, setNote: setNote
  };
  // Run once on load: safe to repeat, and it never drops a task.
  migrate();
})();
