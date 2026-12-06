/*
 * Komorebi — the sidebar's branched menu
 * ------------------------------------------------------------------
 * Mini Games and The Daily Edit are disclosure buttons; each opens a
 * group of links joined by a sage stem with rounded elbows (an SVG drawn
 * here from the rows' real positions, so wrapped labels stay aligned).
 * The link for the current page gets aria-current="page", a coral
 * branch and a dot, and its group opens on load. On Home nothing is
 * current, so both groups start closed. Groups open independently.
 */
(function () {
  "use strict";
  var nav = document.querySelector(".side-nav");
  if (!nav) return;
  var SVG = "http://www.w3.org/2000/svg";
  var TRUNK = 20, RADIUS = 7, GAP = 6; // trunk x (under the parent's icon), elbow radius, space before the label

  // the games go where the Puzzle Shortcuts tiles go (js/config.js)
  var dest = window.PUZZLE_DESTINATIONS || {};
  Array.prototype.forEach.call(nav.querySelectorAll("[data-puzzle]"), function (a) {
    var d = dest[a.getAttribute("data-puzzle")];
    if (!d || !d.url) return;
    a.setAttribute("href", d.url);
    if (d.newTab !== false) { a.target = "_blank"; a.rel = "noopener"; }
  });

  var groups = Array.prototype.slice.call(nav.querySelectorAll(".side-group"));

  function setOpen(g, open) {
    g.toggleAttribute("data-open", open);
    g.querySelector(".side-group__toggle").setAttribute("aria-expanded", String(open));
    g.querySelector(".side-group__body").inert = !open; // closed links stay out of the tab order
    if (open) draw(g);
  }

  groups.forEach(function (g) {
    g.querySelector(".side-group__toggle").addEventListener("click", function () {
      setOpen(g, !g.hasAttribute("data-open"));
    });
  });

  function el(name, attrs) {
    var n = document.createElementNS(SVG, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  // one stem down from the parent, an elbow out to each child; the current
  // child's path is traced again in coral, ending in a dot
  function draw(g) {
    var host = g.querySelector(".side-group__fold"), list = g.querySelector(".side-branch");
    var old = host.querySelector("svg");
    if (old) old.remove();
    var rows = Array.prototype.slice.call(list.children);
    if (!rows.length || !list.offsetHeight) return;
    var endX = parseFloat(getComputedStyle(list).paddingLeft) - GAP;
    if (!list.querySelector('[aria-current="page"]')) g.removeAttribute("data-traced");
    var ys = rows.map(function (li) { return li.offsetTop + li.offsetHeight / 2; });
    var svg = el("svg", { class: "side-branch__lines", width: endX + 4, height: list.offsetHeight, "aria-hidden": "true", focusable: "false" });
    svg.appendChild(el("path", { class: "side-branch__stem", d: "M " + TRUNK + " 0 V " + (ys[ys.length - 1] - RADIUS) }));
    ys.forEach(function (y, i) {
      svg.appendChild(el("path", { class: "side-branch__stem", d: "M " + TRUNK + " " + (y - RADIUS) + " A " + RADIUS + " " + RADIUS + " 0 0 0 " + (TRUNK + RADIUS) + " " + y + " H " + endX }));
      if (rows[i].querySelector('[aria-current="page"]')) {
        var d = "M " + TRUNK + " 0 V " + (y - RADIUS) + " A " + RADIUS + " " + RADIUS + " 0 0 0 " + (TRUNK + RADIUS) + " " + y + " H " + endX;
        var len = (y - RADIUS) + Math.PI * RADIUS / 2 + (endX - TRUNK - RADIUS);
        var reach = el("path", { class: "side-branch__reach", d: d });
        var fresh = g.getAttribute("data-traced") !== String(i); // trace it once; later redraws just place it
        g.setAttribute("data-traced", String(i));
        reach.style.strokeDasharray = len;
        reach.style.strokeDashoffset = fresh ? len : 0;
        svg.appendChild(reach);
        svg.appendChild(el("circle", { class: "side-branch__dot", cx: endX + 1, cy: y, r: 2.6 }));
        if (fresh) requestAnimationFrame(function () { requestAnimationFrame(function () { reach.style.strokeDashoffset = 0; }); });
      }
    });
    host.insertBefore(svg, list);
  }

  // which link is this page? Compare paths only, so a dated edition
  // (?date=...) still matches its section page; in-page anchors never do.
  function normal(path) { return path.replace(/\/index\.html$/, "/"); }
  function markCurrent(path) {
    var here = normal(path || location.pathname);
    Array.prototype.forEach.call(nav.querySelectorAll("a[href]"), function (a) {
      var raw = a.getAttribute("href");
      var on = raw.charAt(0) !== "#" && a.host === location.host && normal(a.pathname) === here;
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    groups.forEach(function (g) {
      var has = !!g.querySelector('[aria-current="page"]');
      if (has) setOpen(g, true); else if (g.hasAttribute("data-open")) draw(g);
    });
  }

  markCurrent();
  // a page restored by Back/Forward re-checks its highlight
  window.addEventListener("pageshow", function (e) { if (e.persisted) markCurrent(); });
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function () { groups.forEach(function (g) { if (g.hasAttribute("data-open")) draw(g); }); });
    groups.forEach(function (g) { ro.observe(g.querySelector(".side-branch")); });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { groups.forEach(function (g) { if (g.hasAttribute("data-open")) draw(g); }); });

  window.KomorebiSideNav = { markCurrent: markCurrent, open: function (name, open) {
    var g = nav.querySelector('.side-group[data-group="' + name + '"]'); if (g) setOpen(g, open !== false);
  } };
})();
