/* =====================================================================
   Komorebi — Study Notes · Draw tab
   A drawing layer over the whole page (saved with the page as meta.ink),
   so you can write and draw anywhere, including over pictures and PDF
   previews. Drawing spaces and diagrams in the note (figure.note-drawing)
   take strokes too. Pointer events cover the mouse, touch and a stylus.
   ===================================================================== */
(function () {
  "use strict";

  var NB = window.NB;
  if (!NB || !NB.ui) return;
  var ui = NB.ui, el = NB.el, $ = NB.$, $$ = NB.$$, doc = NB.doc, page = NB.pageWrap;
  var SVG_NS = "http://www.w3.org/2000/svg";
  var SHAPE_SEL = "path, line, rect, ellipse, circle, polygon, polyline, text";

  /* ---------- settings: pens, highlighter, touch ---------- */
  var prefs = NB.prefs;
  var P = prefs.ink = prefs.ink || {};
  P.pens = P.pens || [{ c: "#3f3836", w: 2.5 }, { c: "#b9746d", w: 2.5 }, { c: "#4b6a8f", w: 2.5 }];
  P.hl = P.hl || { c: "#f5d96b", w: 16 };
  if (P.touch === undefined) P.touch = true;
  P.shapePen = P.shapePen || 0;
  var PEN_COLOURS = [["#3f3836", "Charcoal"], ["#1f1d1c", "Black"], ["#b9746d", "Rose"], ["#a1463c", "Brick"], ["#c0703f", "Terracotta"],
    ["#a7832a", "Mustard"], ["#5e7a4f", "Sage"], ["#3f7a78", "Teal"], ["#4b6a8f", "Slate blue"], ["#7a5a8c", "Plum"]];
  var HL_COLOURS = [["#f5d96b", "Yellow"], ["#f2a7b8", "Pink"], ["#a9d18e", "Green"], ["#9cc8e8", "Blue"], ["#f6b26b", "Orange"], ["#c9b3e6", "Lilac"]];

  var tool = "type";   // type · select · lasso · pen0 · pen1 · pen2 · hl · eraser · line · arrow · rect · ellipse · text

  /* ---------- the page's drawing layer ---------- */
  var layer = document.createElementNS(SVG_NS, "svg");
  layer.setAttribute("class", "nb-ink");
  layer.setAttribute("id", "nb-ink");
  layer.setAttribute("aria-hidden", "true");
  page.appendChild(layer);

  function cleanInk(markup) {
    if (!markup) return "";
    var t = document.createElement("template");
    t.innerHTML = NB.sanitize('<svg xmlns="' + SVG_NS + '">' + markup + "</svg>", true);
    var s = t.content.querySelector("svg");
    return s ? s.innerHTML : "";
  }
  function renderLayer() {
    layer.innerHTML = cleanInk(NB.getMeta("ink"));
    picked = [];
    fitLayer();
  }
  function saveLayer() {
    var c = layer.cloneNode(true);
    $$("[data-live]", c).forEach(function (n) { n.remove(); });
    $$(".is-picked", c).forEach(function (n) { n.classList.remove("is-picked"); if (!n.getAttribute("class")) n.removeAttribute("class"); });
    NB.setMeta("ink", c.innerHTML.trim() || null);
    fitLayer();
  }
  // the page grows to hold the lowest stroke
  function fitLayer() {
    var h = 0;
    try { if (layer.firstChild) { var b = layer.getBBox(); h = b.y + b.height; } } catch (e) { h = 0; }
    page.style.minHeight = h ? Math.ceil(h + 60) + "px" : "";
  }
  NB.on("load", function () { renderLayer(); if (!NB.loaded) use("type"); });
  NB.on("meta", renderLayer);

  /* ---------- coordinates and targets ---------- */
  function local(svg, x, y) {
    var m = svg.getScreenCTM();
    if (!m) return { x: x, y: y };
    var p = svg.createSVGPoint();
    p.x = x;
    p.y = y;
    p = p.matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  function unit(svg) { var m = svg.getScreenCTM(); return m ? 1 / Math.sqrt(m.a * m.a + m.b * m.b) : 1; }
  // a drawing space in the note under the pointer, or the page layer
  function targetAt(x, y) {
    var figs = $$("figure.note-drawing svg.note-ink", doc);
    for (var i = 0; i < figs.length; i++) {
      var r = figs[i].getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return figs[i];
    }
    return layer;
  }
  function commit(svg) { if (svg === layer) saveLayer(); else NB.markDirty(); }
  function shapesAt(x, y, r) {
    var out = [];
    [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * .7, r * .7], [-r * .7, -r * .7], [r * .7, -r * .7], [-r * .7, r * .7]].forEach(function (d) {
      document.elementsFromPoint(x + d[0], y + d[1]).forEach(function (n) {
        if (n.namespaceURI !== SVG_NS || !n.matches(SHAPE_SEL) || n.hasAttribute("data-live")) return;
        var host = n.closest("svg");
        if (!host || !(host === layer || (host.classList.contains("note-ink") && NB.inDoc(host)))) return;
        while (n.parentNode && n.parentNode !== host && n.parentNode.nodeName !== "svg") n = n.parentNode;
        if (out.indexOf(n) < 0) out.push(n);
      });
    });
    return out;
  }
  function make(tag, attrs, parent) {
    var n = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs).forEach(function (k) { if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(n);
    return n;
  }
  function r1(v) { return Math.round(v * 10) / 10; }
  function smooth(pts) {
    if (pts.length === 1) return "M" + r1(pts[0].x) + " " + r1(pts[0].y) + "l0.01 0";
    var d = "M" + r1(pts[0].x) + " " + r1(pts[0].y);
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
      d += "Q" + r1(pts[i].x) + " " + r1(pts[i].y) + " " + r1(mx) + " " + r1(my);
    }
    var last = pts[pts.length - 1];
    return d + "L" + r1(last.x) + " " + r1(last.y);
  }
  function shapePath(kind, a, b, k) {
    if (kind === "line") return "M" + r1(a.x) + " " + r1(a.y) + "L" + r1(b.x) + " " + r1(b.y);
    if (kind === "arrow") {
      var ang = Math.atan2(b.y - a.y, b.x - a.x), l = 14 * k;
      return "M" + r1(a.x) + " " + r1(a.y) + "L" + r1(b.x) + " " + r1(b.y) +
        "M" + r1(b.x - l * Math.cos(ang - .45)) + " " + r1(b.y - l * Math.sin(ang - .45)) + "L" + r1(b.x) + " " + r1(b.y) +
        "L" + r1(b.x - l * Math.cos(ang + .45)) + " " + r1(b.y - l * Math.sin(ang + .45));
    }
    var x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
    if (kind === "rect") return "M" + r1(x) + " " + r1(y) + "h" + r1(w) + "v" + r1(h) + "h" + r1(-w) + "z";
    var rx = w / 2, ry = h / 2, cx = x + rx, cy = y + ry;
    return "M" + r1(cx - rx) + " " + r1(cy) + "a" + r1(rx) + " " + r1(ry) + " 0 1 0 " + r1(2 * rx) + " 0a" + r1(rx) + " " + r1(ry) + " 0 1 0 " + r1(-2 * rx) + " 0z";
  }
  function constrain(kind, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    if (kind === "rect" || kind === "ellipse") { var m = Math.max(Math.abs(dx), Math.abs(dy)); return { x: a.x + Math.sign(dx || 1) * m, y: a.y + Math.sign(dy || 1) * m }; }
    var ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), len = Math.sqrt(dx * dx + dy * dy);
    return { x: a.x + len * Math.cos(ang), y: a.y + len * Math.sin(ang) };
  }

  /* ---------- the ruler: drag to move, drag the knob or scroll to turn ---------- */
  var ruler = { on: false, x: 40, y: 120, a: 0, w: 560, h: 54 };
  var rulerEl = el("div", { class: "nb-ruler", "aria-hidden": "true" }, [el("span", { class: "nb-ruler__angle" }), el("span", { class: "nb-ruler__knob", title: "Drag to turn" })]);
  rulerEl.hidden = true;
  page.appendChild(rulerEl);
  function drawRuler() {
    rulerEl.hidden = !ruler.on || !NB.loaded;
    rulerEl.style.left = ruler.x + "px";
    rulerEl.style.top = ruler.y + "px";
    rulerEl.style.width = ruler.w + "px";
    rulerEl.style.transform = "rotate(" + ruler.a + "deg)";
    rulerEl.firstChild.textContent = Math.round(((ruler.a % 360) + 360) % 360) + "°";
  }
  function pagePoint(x, y) { return local(layer, x, y); }
  function rulerEdge() {
    var cx = ruler.x + ruler.w / 2, cy = ruler.y + ruler.h / 2, t = ruler.a * Math.PI / 180;
    function rot(dx, dy) { return { x: cx + dx * Math.cos(t) - dy * Math.sin(t), y: cy + dx * Math.sin(t) + dy * Math.cos(t) }; }
    return [rot(-ruler.w / 2, -ruler.h / 2), rot(ruler.w / 2, -ruler.h / 2)];
  }
  function project(p, e) {
    var dx = e[1].x - e[0].x, dy = e[1].y - e[0].y, L = dx * dx + dy * dy;
    var t = ((p.x - e[0].x) * dx + (p.y - e[0].y) * dy) / L;
    var q = { x: e[0].x + t * dx, y: e[0].y + t * dy };
    return { q: q, d: Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y)) };
  }
  function showRuler(on) {
    ruler.on = on;
    if (on) {
      var s = NB.scrollEl, pr = page.getBoundingClientRect(), sr = s.getBoundingClientRect();
      var p = pagePoint(sr.left + 60, Math.max(sr.top, pr.top) + 140);
      ruler.x = Math.max(10, p.x);
      ruler.y = p.y;
      ruler.w = Math.min(560, Math.max(260, page.clientWidth - 80));
    }
    drawRuler();
  }
  rulerEl.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    e.stopPropagation();
    try { rulerEl.setPointerCapture(e.pointerId); } catch (err) { /* a pointer the browser no longer tracks */ }
    var turning = e.target.classList.contains("nb-ruler__knob");
    var start = pagePoint(e.clientX, e.clientY), sx = ruler.x, sy = ruler.y;
    var cx = ruler.x + ruler.w / 2, cy = ruler.y + ruler.h / 2;
    function move(ev) {
      var p = pagePoint(ev.clientX, ev.clientY);
      if (turning) {
        var a = Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI;
        ruler.a = ev.shiftKey ? Math.round(a / 15) * 15 : Math.round(a);
      } else { ruler.x = sx + p.x - start.x; ruler.y = sy + p.y - start.y; }
      drawRuler();
    }
    function up() { rulerEl.removeEventListener("pointermove", move); rulerEl.removeEventListener("pointerup", up); rulerEl.removeEventListener("pointercancel", up); }
    rulerEl.addEventListener("pointermove", move);
    rulerEl.addEventListener("pointerup", up);
    rulerEl.addEventListener("pointercancel", up);
  });
  rulerEl.addEventListener("wheel", function (e) {
    e.preventDefault();
    ruler.a += (e.deltaY > 0 ? 1 : -1) * (e.shiftKey ? 15 : 1);
    drawRuler();
  }, { passive: false });

  /* ---------- choosing a tool ---------- */
  function isPen(t) { return /^pen\d$/.test(t) || t === "hl"; }
  function isShape(t) { return /^(line|arrow|rect|ellipse)$/.test(t); }
  function use(t) {
    if (!NB.loaded && t !== "type") return;
    tool = t;
    if (/^pen\d$/.test(t)) P.shapePen = +t.slice(3);
    NB.savePrefs();
    page.classList.toggle("is-inking", t !== "type");
    page.setAttribute("data-ink", t);
    layer.style.touchAction = P.touch ? "none" : "pan-x pan-y";
    if (t !== "select" && t !== "lasso") pick([]);
    if (t !== "type") { ui.closePopover(); if (ui.active !== "draw") ui.select("draw"); }
    ui.refresh();
  }
  function penOf(t) { return t === "hl" ? P.hl : P.pens[+String(t).slice(3)] || P.pens[0]; }

  /* ---------- selection (select and lasso) ---------- */
  var picked = [];
  function pick(list) {
    picked.forEach(function (n) { n.classList.remove("is-picked"); if (!n.getAttribute("class")) n.removeAttribute("class"); });
    picked = list.filter(function (n) { return n.isConnected; });
    picked.forEach(function (n) { n.classList.add("is-picked"); });
    ui.refresh();
  }
  function translateOf(n) {
    var m = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(n.getAttribute("transform") || "");
    return m ? { x: +m[1], y: +m[2] } : { x: 0, y: 0 };
  }
  function deletePicked() {
    if (!picked.length) return;
    NB.checkpoint();
    var hosts = [];
    picked.forEach(function (n) { var h = n.closest("svg"); if (hosts.indexOf(h) < 0) hosts.push(h); n.remove(); });
    picked = [];
    hosts.forEach(commit);
    ui.refresh();
  }
  function inPolygon(x, y, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  function allShapes() {
    var out = [];
    [layer].concat($$("figure.note-drawing svg.note-ink", doc)).forEach(function (svg) {
      Array.prototype.forEach.call(svg.children, function (n) { if (n.matches(SHAPE_SEL + ", g") && !n.hasAttribute("data-live")) out.push(n); });
    });
    return out;
  }

  /* ---------- labels: the text tool, and double-clicking a label ---------- */
  function editText(anchor, initial, done) {
    var input = el("input", { type: "text", value: initial || "", maxlength: "120", "aria-label": "Label", class: "nb-ink-text" });
    var ok = ui.button(initial ? "Update" : "Add", function () { var v = input.value.trim(); ui.closePopover(); done(v); }, "btn--primary");
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); ok.click(); } });
    ui.popover(anchor, el("div", { class: "nb-ink-label" }, [input, ok]), { label: "Label" });
    setTimeout(function () { input.focus(); input.select(); }, 0);
  }
  function pointAnchor(x, y) {
    var a = el("span", { class: "nb-anchor", style: "left:" + x + "px;top:" + y + "px" });
    document.body.appendChild(a);
    setTimeout(function () { a.remove(); }, 60000);
    return a;
  }
  layer.addEventListener("dblclick", function (e) {
    if (tool !== "select" && tool !== "lasso") return;
    var t = shapesAt(e.clientX, e.clientY, 4).filter(function (n) { return n.nodeName === "text"; })[0];
    if (!t) return;
    editText(t, t.textContent, function (v) {
      NB.checkpoint();
      if (v) t.textContent = v; else t.remove();
      commit(t.ownerSVGElement || layer);
    });
  });

  /* ---------- drawing with the pointer ---------- */
  var act = null, penSeen = 0;
  layer.addEventListener("pointerdown", function (e) {
    if (tool === "type" || !NB.loaded) return;
    if (e.pointerType === "pen") penSeen = Date.now();
    if (e.pointerType === "touch" && (!P.touch || Date.now() - penSeen < 3000)) return;   // palm rejection while a stylus is in use
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    ui.closePopover();
    var svg = targetAt(e.clientX, e.clientY), p = local(svg, e.clientX, e.clientY), k = unit(svg);
    if (isPen(tool)) {
      NB.checkpoint();
      var pen = penOf(tool), w = pen.w * (e.pointerType === "pen" && e.pressure ? .6 + e.pressure * .8 : 1);
      var path = make("path", {
        d: smooth([p]), fill: "none", stroke: pen.c, "stroke-width": r1(w * k), "stroke-linecap": tool === "hl" ? "butt" : "round", "stroke-linejoin": "round",
        "stroke-opacity": tool === "hl" ? ".45" : null, class: tool === "hl" ? "note-ink-hl" : null
      }, svg);
      var edge = ruler.on && svg === layer ? rulerEdge() : null, snap = edge && project(p, edge).d < 30;
      act = { kind: "pen", svg: svg, path: path, pts: [p], snap: snap ? edge : null };
    } else if (isShape(tool)) {
      NB.checkpoint();
      var sp = P.pens[P.shapePen] || P.pens[0];
      act = { kind: "shape", svg: svg, a: p, k: k, path: make("path", { d: shapePath(tool, p, p, k), fill: "none", stroke: sp.c, "stroke-width": r1(sp.w * k), "stroke-linecap": "round", "stroke-linejoin": "round" }, svg) };
    } else if (tool === "eraser") {
      NB.checkpoint();
      act = { kind: "erase", hosts: [] };
      erase(e);
    } else if (tool === "text") {
      var anchor = pointAnchor(e.clientX, e.clientY);
      var sp2 = P.pens[P.shapePen] || P.pens[0];
      editText(anchor, "", function (v) {
        anchor.remove();
        if (!v) return;
        NB.checkpoint();
        var t = make("text", { x: r1(p.x), y: r1(p.y), "font-size": r1(20 * k), "font-family": "Lora, Georgia, serif", fill: sp2.c }, svg);
        t.textContent = v;
        commit(svg);
      });
      return;
    } else if (tool === "select" || tool === "lasso") {
      var hit = shapesAt(e.clientX, e.clientY, 5)[0];
      var onPicked = hit && picked.indexOf(hit) >= 0;
      if (!onPicked && picked.length && tool === "lasso") {
        var inBox = picked.some(function (n) { var b = n.getBoundingClientRect(); return e.clientX >= b.left - 4 && e.clientX <= b.right + 4 && e.clientY >= b.top - 4 && e.clientY <= b.bottom + 4; });
        if (inBox) onPicked = true;
      }
      if (hit && tool === "select" && !onPicked) { pick(e.shiftKey ? picked.concat([hit]) : [hit]); onPicked = true; }
      if (onPicked) {
        NB.checkpoint();
        act = { kind: "move", start: { x: e.clientX, y: e.clientY }, items: picked.map(function (n) { return { n: n, t: translateOf(n), svg: n.closest("svg") }; }) };
      } else {
        pick([]);
        var lp = make("path", { "data-live": "", class: "nb-lasso", d: "" }, layer);
        act = { kind: "lasso", pts: [{ x: e.clientX, y: e.clientY }], path: lp };
      }
    }
    if (act) { try { layer.setPointerCapture(e.pointerId); } catch (err) { /* a pointer the browser no longer tracks */ } }
  });
  function erase(e) {
    shapesAt(e.clientX, e.clientY, 6).forEach(function (n) {
      var h = n.closest("svg");
      if (act.hosts.indexOf(h) < 0) act.hosts.push(h);
      n.remove();
    });
  }
  layer.addEventListener("pointermove", function (e) {
    if (!act) return;
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (!evs.length) evs = [e];
    if (act.kind === "pen") {
      evs.forEach(function (ev) {
        var p = local(act.svg, ev.clientX, ev.clientY), last = act.pts[act.pts.length - 1];
        if (Math.abs(p.x - last.x) + Math.abs(p.y - last.y) > .6) act.pts.push(p);
      });
      if (act.snap) {
        var a = project(act.pts[0], act.snap).q, b = project(act.pts[act.pts.length - 1], act.snap).q;
        act.path.setAttribute("d", "M" + r1(a.x) + " " + r1(a.y) + "L" + r1(b.x) + " " + r1(b.y));
      } else act.path.setAttribute("d", smooth(act.pts));
    } else if (act.kind === "shape") {
      var b2 = local(act.svg, e.clientX, e.clientY);
      if (e.shiftKey) b2 = constrain(tool, act.a, b2);
      act.path.setAttribute("d", shapePath(tool, act.a, b2, act.k));
    } else if (act.kind === "erase") {
      evs.forEach(erase);
    } else if (act.kind === "move") {
      act.items.forEach(function (it) {
        var a1 = local(it.svg, act.start.x, act.start.y), b1 = local(it.svg, e.clientX, e.clientY);
        it.n.setAttribute("transform", "translate(" + r1(it.t.x + b1.x - a1.x) + " " + r1(it.t.y + b1.y - a1.y) + ")");
      });
    } else if (act.kind === "lasso") {
      act.pts.push({ x: e.clientX, y: e.clientY });
      act.path.setAttribute("d", act.pts.map(function (q, i) { var l = local(layer, q.x, q.y); return (i ? "L" : "M") + r1(l.x) + " " + r1(l.y); }).join("") + "Z");
    }
  });
  function finish() {
    if (!act) return;
    var a = act;
    act = null;
    if (a.kind === "pen" || a.kind === "shape") commit(a.svg);
    else if (a.kind === "erase") a.hosts.forEach(commit);
    else if (a.kind === "move") {
      var hosts = [];
      a.items.forEach(function (it) { if (hosts.indexOf(it.svg) < 0) hosts.push(it.svg); });
      hosts.forEach(commit);
    } else if (a.kind === "lasso") {
      a.path.remove();
      if (a.pts.length > 3) pick(allShapes().filter(function (n) {
        var b = n.getBoundingClientRect();
        return inPolygon(b.left + b.width / 2, b.top + b.height / 2, a.pts);
      }));
    }
  }
  layer.addEventListener("pointerup", finish);
  layer.addEventListener("pointercancel", finish);
  document.addEventListener("keydown", function (e) {
    if (tool === "type" || !NB.loaded) return;
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName)) return;
    if ((e.key === "Delete" || e.key === "Backspace") && picked.length) { e.preventDefault(); deletePicked(); }
    else if (e.key === "Escape" && !document.querySelector(".nb-pop")) { e.preventDefault(); use("type"); NB.restore(); }
  });

  /* ---------- the Draw tab ---------- */
  ui.tool("draw", "mode", { id: "ink-type", label: "Type (stop drawing)", icon: "type", type: "toggle", prio: 1, keys: "Alt+Shift+0", run: function () { use("type"); NB.restore(); }, pressed: function () { return tool === "type"; } });
  ui.tool("draw", "mode", { id: "ink-select", label: "Select drawings", icon: "select", type: "toggle", prio: 1, hint: "Drag to move · Delete removes · double-click a label to edit it", run: function () { use("select"); }, pressed: function () { return tool === "select"; } });
  ui.tool("draw", "mode", { id: "ink-lasso", label: "Lasso select", icon: "lasso", type: "toggle", prio: 2, run: function () { use("lasso"); }, pressed: function () { return tool === "lasso"; } });

  function penMenu(which) {
    return function (close) {
      var pen = penOf(which), hl = which === "hl";
      var wrap = el("div", { class: "nb-penpick" });
      wrap.appendChild(ui.swatches({
        colors: hl ? HL_COLOURS : PEN_COLOURS, current: pen.c, label: "Colour",
        pick: function (c) { pen.c = c; NB.savePrefs(); use(which); close(); }
      }));
      var widths = hl ? [8, 12, 16, 24, 32] : [1, 1.8, 2.5, 4, 6, 9];
      var row = el("div", { class: "nb-penpick__widths", role: "group", "aria-label": "Thickness" });
      widths.forEach(function (w) {
        var b = el("button", { type: "button", class: "nb-penpick__w" + (pen.w === w ? " is-on" : ""), "aria-label": w + " pixels", "data-tip": w + " px" }, [el("span", { style: "height:" + Math.min(w, 18) + "px;background:" + pen.c + (hl ? ";opacity:.5" : "") })]);
        b.addEventListener("click", function () { pen.w = w; NB.savePrefs(); use(which); close(); });
        row.appendChild(b);
      });
      var range = el("input", { type: "range", min: hl ? "4" : "0.5", max: hl ? "40" : "24", step: "0.5", value: String(pen.w), "aria-label": "Custom thickness" });
      var val = el("span", { class: "nb-penpick__val", text: pen.w + " px" });
      range.addEventListener("input", function () { pen.w = +range.value; val.textContent = pen.w + " px"; NB.savePrefs(); });
      range.addEventListener("change", function () { use(which); });
      wrap.appendChild(el("p", { class: "nb-pop__head", text: "Thickness" }));
      wrap.appendChild(row);
      wrap.appendChild(el("label", { class: "nb-penpick__range" }, [range, val]));
      return wrap;
    };
  }
  [0, 1, 2].forEach(function (i) {
    ui.tool("draw", "pens", {
      id: "pen" + i, label: "Pen " + (i + 1), icon: "pen", type: "split", prio: i ? 2 : 1, menuLabel: "Pen " + (i + 1) + " colour and thickness",
      bar: function () { return P.pens[i].c; }, run: function () { use("pen" + i); }, pressed: function () { return tool === "pen" + i; }, menu: penMenu("pen" + i)
    });
  });
  ui.tool("draw", "pens", {
    id: "ink-hl", label: "Highlighter pen", icon: "marker", type: "split", prio: 1, menuLabel: "Highlighter colour and thickness",
    bar: function () { return P.hl.c; }, run: function () { use("hl"); }, pressed: function () { return tool === "hl"; }, menu: penMenu("hl")
  });
  ui.tool("draw", "erase", {
    id: "ink-eraser", label: "Eraser", icon: "eraser", type: "split", prio: 1, menuLabel: "Eraser options",
    hint: "Rub over a stroke to remove it",
    run: function () { use("eraser"); }, pressed: function () { return tool === "eraser"; },
    menu: function () {
      return [
        { label: "Stroke eraser", icon: "eraser", run: function () { use("eraser"); } },
        { sep: true },
        {
          label: "Clear all drawing on this page", icon: "trash", disabled: !layer.firstChild, run: function () {
            if (!window.confirm("Remove every drawing from this page's drawing layer? You can undo this.")) return;
            NB.checkpoint();
            layer.textContent = "";
            saveLayer();
          }
        }
      ];
    }
  });
  ui.tool("draw", "erase", { id: "ink-delete", label: "Delete selected drawing", icon: "trash", prio: 3, run: deletePicked, disabled: function () { return !picked.length; } });
  [["line", "Line", "line"], ["arrow", "Arrow", "arrow"], ["rect", "Rectangle", "rect"], ["ellipse", "Ellipse", "ellipse"]].forEach(function (s, i) {
    ui.tool("draw", "shapes", {
      id: "ink-" + s[0], label: s[1], icon: s[2], type: "toggle", prio: i < 2 ? 2 : 3, hint: "Shift keeps it straight or even; uses the last pen's colour",
      run: function () { use(s[0]); }, pressed: function () { return tool === s[0]; }
    });
  });
  ui.tool("draw", "shapes", { id: "ink-text", label: "Text label", icon: "type", type: "toggle", prio: 3, hint: "Click where the label should go", run: function () { use("text"); }, pressed: function () { return tool === "text"; } });
  ui.tool("draw", "aids", { id: "ink-ruler", label: "Ruler", icon: "ruler", type: "toggle", prio: 2, hint: "Pen strokes that start on its edge are straight", run: function () { showRuler(!ruler.on); }, pressed: function () { return ruler.on; } });
  ui.tool("draw", "aids", {
    id: "ink-touch", label: "Draw with touch", icon: "touch", type: "toggle", prio: 3, always: true,
    hint: "Off: a finger scrolls and only a stylus or mouse draws",
    run: function () { P.touch = !P.touch; NB.savePrefs(); layer.style.touchAction = P.touch ? "none" : "pan-x pan-y"; }, pressed: function () { return !!P.touch; }
  });
  NB.on("load", function () { if (!NB.loaded) showRuler(false); else drawRuler(); });

  NB.ink = { use: use, get tool() { return tool; }, layer: layer };
})();
