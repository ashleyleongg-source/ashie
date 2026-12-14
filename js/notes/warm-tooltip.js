/* Warm tooltip: a plain-JS port of the WarmTooltip component from React Bits.
   The triggers of one group share a single label. The first one waits
   (delay) and pops in; while the group is warm (a label is open, or closed
   less than warmWindow ago) the next trigger opens at once and the label
   glides over to it (travel), its text sliding across. Keyboard focus opens
   it instantly; on touch a long press opens it and swallows the click.

   var g = WarmTooltip.group({ delay: 400, warmWindow: 300, travel: 320 });
   var t = g.add(button, { content: "Bold", shortcut: "⌘B", side: "top" });
   t.set({ side: "bottom" });   t.remove();   g.reset();   g.destroy();
*/
(function () {
  "use strict";

  var EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
  var GLIDE = "cubic-bezier(0.3, 1.18, 0.55, 1)";   // a spring with a little bounce
  var SIGN = { top: 1, bottom: -1, left: -1, right: 1 };
  var ORIGIN = { top: "center bottom", bottom: "center top", left: "right center", right: "left center" };
  var SIZES = { sm: { font: 11.5, px: 8, py: 5 }, md: { font: 12.5, px: 10, py: 6 }, lg: { font: 13.5, px: 12, py: 7 } };
  var MARGIN = 8, HOLD_SLOP = 10, SWAP = 140, SWAP_SHIFT = 10, RISE = 4, GRACE = 80;
  var TIP_DEFAULTS = {
    content: "", shortcut: null, side: "top", delay: null, warmWindow: null,
    surfaceColor: "#f5f5f5", inkColor: "#18181b", size: "md", radius: 8, gap: 8, arrow: true,
    popDuration: 160, popScale: 0.94, popBlur: 4, showFuse: false, longPress: 500, disabled: false
  };
  var uid = 0;

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function now() { return performance.now(); }
  function horizontal(side) { return side === "top" || side === "bottom"; }
  function reduced() { return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; }
  function anchorOf(r, side, gap) {
    if (side === "top") return [r.left + r.width / 2, r.top - gap];
    if (side === "bottom") return [r.left + r.width / 2, r.bottom + gap];
    if (side === "left") return [r.left - gap, r.top + r.height / 2];
    return [r.right + gap, r.top + r.height / 2];
  }
  function layoutOf(x, y, w, h, side) {
    if (horizontal(side)) return { X: clamp(x - w / 2, MARGIN, Math.max(MARGIN, innerWidth - MARGIN - w)), Y: side === "top" ? y - h : y };
    return { X: side === "left" ? x - w : x, Y: clamp(y - h / 2, MARGIN, Math.max(MARGIN, innerHeight - MARGIN - h)) };
  }

  function group(gopts) {
    var g = { delay: 400, warmWindow: 300, travel: 320, lean: 0, onWarmChange: null };
    Object.keys(gopts || {}).forEach(function (k) { if (gopts[k] !== undefined) g[k] = gopts[k]; });
    var id = "warm-tooltip-" + (++uid);
    var st = { state: "closed", current: null, warmUntil: -Infinity, warm: false, closeTimer: 0, leaveTimer: 0, warmTimer: 0 };
    var tips = [];
    var label = null, box = null, arrowEl = null, layer = null, presence = null, raf = 0;

    function isWarm() { return st.state !== "closed" || now() < st.warmUntil; }
    function notify() {
      var w = isWarm();
      if (w === st.warm) return;
      st.warm = w;
      if (g.onWarmChange) g.onWarmChange(w);
    }

    function build() {
      label = document.createElement("span");
      label.id = id;
      label.setAttribute("role", "tooltip");
      label.className = "warm-tooltip";
      box = document.createElement("span");
      box.className = "warm-tooltip__box";
      arrowEl = document.createElement("span");
      arrowEl.className = "warm-tooltip__arrow";
      arrowEl.setAttribute("aria-hidden", "true");
      box.appendChild(arrowEl);
      label.appendChild(box);
      document.body.appendChild(label);
      window.addEventListener("scroll", follow, { capture: true, passive: true });
      window.addEventListener("resize", follow);
      document.addEventListener("visibilitychange", onHidden);
    }
    function teardown() {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", follow, { capture: true });
      window.removeEventListener("resize", follow);
      document.removeEventListener("visibilitychange", onHidden);
      if (label) label.remove();
      label = box = arrowEl = layer = presence = null;
    }
    function makeLayer(c) {
      var l = document.createElement("span");
      l.className = "warm-tooltip__layer";
      var t = document.createElement("span");
      t.className = "warm-tooltip__text";
      t.appendChild(document.createTextNode(c.content));
      if (c.shortcut) {
        var k = document.createElement("kbd");
        k.className = "warm-tooltip__kbd";
        k.textContent = c.shortcut;
        t.appendChild(k);
      }
      l.appendChild(t);
      box.insertBefore(l, arrowEl);
      return l;
    }
    // place the label at the trigger; glide: animate there over `travel`
    function place(c, glide) {
      var text = layer.firstChild;
      var w = text.offsetWidth + c.px * 2, h = text.offsetHeight + c.py * 2;
      var a = anchorOf(c.trigger.getBoundingClientRect(), c.side, c.gap);
      var L = layoutOf(a[0], a[1], w, h, c.side);
      var arrowAt = horizontal(c.side) ? clamp(a[0] - L.X, 10, w - 10) : clamp(a[1] - L.Y, 10, h - 10);
      var t = glide ? g.travel + "ms " + GLIDE : "0s";
      label.style.transition = ["transform", "width", "height"].map(function (p) { return p + " " + t; }).join(", ");
      arrowEl.style.transition = glide ? "left " + t + ", top " + t : "none";
      label.style.transform = "translate(" + L.X + "px, " + L.Y + "px)";
      label.style.width = w + "px";
      label.style.height = h + "px";
      arrowEl.style.left = horizontal(c.side) ? arrowAt + "px" : "";
      arrowEl.style.top = horizontal(c.side) ? "" : arrowAt + "px";
    }
    function paintVars(c) {
      label.dataset.side = c.side;
      arrowEl.dataset.side = c.side;
      arrowEl.hidden = !c.arrow;
      var v = { "--wt-surface": c.surfaceColor, "--wt-ink": c.inkColor, "--wt-radius": c.radius + "px", "--wt-font": c.font + "px", "--wt-origin": ORIGIN[c.side] };
      Object.keys(v).forEach(function (k) { label.style.setProperty(k, v[k]); });
    }
    function popIn(c) {
      if (presence) presence.cancel();
      if (reduced()) { presence = null; return; }
      var rise = RISE * SIGN[c.side] * (c.side === "left" ? -1 : 1);
      var from = horizontal(c.side) ? "translate(0px, " + rise + "px)" : "translate(" + rise + "px, 0px)";
      presence = box.animate([
        { opacity: 0, transform: from + " scale(" + c.popScale + ")", filter: "blur(" + c.popBlur + "px)" },
        { opacity: 1, transform: "none", filter: "blur(0px)" }
      ], { duration: c.popDuration, easing: EASE_OUT, fill: "forwards" });
    }
    function lean(dir, c) {
      if (!g.lean || reduced()) return;
      var deg = -dir * g.lean * SIGN[c.side];
      box.animate([{ rotate: "0deg" }, { rotate: deg + "deg", offset: 0.3 }, { rotate: "0deg" }], { duration: g.travel + 120, easing: "ease-out" });
    }

    function show(c, mode) {
      clearTimeout(st.closeTimer);
      clearTimeout(st.leaveTimer);
      if (!label) build();
      var prev = st.current, fresh = st.state === "closed";
      var dir = 0, across = !horizontal(c.side);
      if (prev && prev !== c && !fresh) {
        var p = anchorOf(prev.trigger.getBoundingClientRect(), prev.side, prev.gap);
        var n = anchorOf(c.trigger.getBoundingClientRect(), c.side, c.gap);
        dir = Math.sign(across ? n[1] - p[1] : n[0] - p[0]) || 1;
      }
      if (prev && prev !== c) prev.trigger.removeAttribute("aria-describedby");
      c.trigger.setAttribute("aria-describedby", id);
      st.current = c;
      st.state = "open";
      st.instant = mode === "instant";
      label.hidden = false;
      paintVars(c);
      var calm = reduced();

      // the text: on a move the old words slide out as the new ones slide in
      var old = layer;
      layer = makeLayer(c);
      if (old && old !== layer) {
        if (dir && !calm) {
          var shift = function (s) { return across ? "translateY(" + s + "px)" : "translateX(" + s + "px)"; };
          var out = old.animate([{ opacity: 1, transform: "none", filter: "blur(0px)" }, { opacity: 0, transform: shift(-SWAP_SHIFT * dir), filter: "blur(3px)" }], { duration: SWAP, easing: EASE_OUT, fill: "forwards" });
          out.onfinish = function () { old.remove(); };
          layer.animate([{ opacity: 0, transform: shift(SWAP_SHIFT * dir), filter: "blur(3px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { duration: SWAP, easing: EASE_OUT });
        } else old.remove();
      }

      var moving = !fresh && mode !== "instant";
      if (moving && !calm && g.travel > 0) {
        place(c, true);
        lean(dir, c);
        if (presence) { presence.cancel(); presence = null; }
        box.animate([{ opacity: parseFloat(getComputedStyle(box).opacity) || 0 }, { opacity: 1 }], { duration: 120, easing: EASE_OUT });
      } else {
        place(c, false);
        if (fresh && mode === "cold") popIn(c);
        else if (presence) { presence.cancel(); presence = null; }
      }
      notify();
    }
    function finishClose() {
      st.state = "closed";
      if (st.current) st.current.trigger.removeAttribute("aria-describedby");
      st.current = null;
      if (presence) { presence.cancel(); presence = null; }
      if (label) label.hidden = true;
      notify();
    }
    function beginClose(instant) {
      var c = st.current;
      if (!c || st.state !== "open") return;
      st.state = "closing";
      st.warmUntil = now() + c.warmWindow;
      clearTimeout(st.warmTimer);
      st.warmTimer = setTimeout(notify, c.warmWindow + 1);
      if (instant || reduced()) { finishClose(); return; }
      var ms = Math.round(c.popDuration * 0.8);
      var rise = RISE * SIGN[c.side] * (c.side === "left" ? -1 : 1);
      var to = horizontal(c.side) ? "translate(0px, " + rise + "px)" : "translate(" + rise + "px, 0px)";
      if (presence) presence.cancel();
      presence = box.animate([
        { opacity: 1, transform: "none", filter: "blur(0px)" },
        { opacity: 0, transform: to + " scale(" + c.popScale + ")", filter: "blur(" + c.popBlur + "px)" }
      ], { duration: ms, easing: EASE_OUT, fill: "forwards" });
      st.closeTimer = setTimeout(finishClose, ms);
    }
    function hide(c, instant) {
      if (!st.current || st.current !== c || st.state !== "open") return;
      clearTimeout(st.leaveTimer);
      if (instant || st.instant) { beginClose(true); return; }
      st.leaveTimer = setTimeout(function () { beginClose(false); }, GRACE);
    }
    function follow() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        if (st.current && st.state !== "closed" && layer) place(st.current, false);
      });
    }
    function onHidden() { if (document.visibilityState === "hidden" && st.current) hide(st.current, true); }
    function onOutside(e) {
      var c = st.current;
      if (c && st.state === "open" && !c.trigger.contains(e.target)) hide(c, false);
    }
    document.addEventListener("pointerdown", onOutside, true);

    /* ---------- one trigger ---------- */
    function add(trigger, topts) {
      var c = { trigger: trigger }, timer = 0, pressTimer = 0, press0 = null, suppressClick = false, fuse = null;
      function set(o) {
        Object.keys(TIP_DEFAULTS).forEach(function (k) { if (c[k] === undefined) c[k] = TIP_DEFAULTS[k]; });
        Object.keys(o || {}).forEach(function (k) { if (o[k] !== undefined) c[k] = o[k]; });
        var s = SIZES[c.size] || SIZES.md;
        c.font = s.font; c.px = s.px; c.py = s.py;
        c.warmWindow = c.warmWindow == null ? g.warmWindow : c.warmWindow;
        c.coldDelay = c.delay == null ? g.delay : c.delay;
        trigger.style.setProperty("--wt-surface", c.surfaceColor);
        if (c.showFuse && !fuse) {
          fuse = document.createElement("span");
          fuse.className = "warm-tooltip__fuse";
          fuse.setAttribute("aria-hidden", "true");
          fuse.dataset.fuse = "idle";
          trigger.appendChild(fuse);
        } else if (!c.showFuse && fuse) { fuse.remove(); fuse = null; }
        if (fuse) fuse.dataset.side = c.side;
        if (c.disabled) { cancelPress(); hideMe(true); }
        else if (st.current === c && st.state === "open") { paintVars(c); if (layer) { var old = layer; layer = makeLayer(c); old.remove(); place(c, false); } }
      }
      function setFuse(v, ms) {
        if (!fuse) return;
        trigger.style.setProperty("--wt-fuse-ms", (ms || c.coldDelay) + "ms");
        fuse.dataset.fuse = v;
      }
      function hideMe(instant) { clearTimeout(timer); setFuse("idle"); hide(c, instant); }
      function arm() {
        if (isWarm()) { show(c, "warm"); return; }
        setFuse("arming");
        clearTimeout(timer);
        timer = setTimeout(function () { setFuse("idle"); show(c, "cold"); }, c.coldDelay);
      }
      function cancelPress() {
        clearTimeout(pressTimer);
        if (!press0) return;
        press0 = null;
        delete trigger.dataset.pressing;
        setFuse("idle");
      }
      var h = {
        pointerenter: function (e) { if (!c.disabled && e.pointerType !== "touch" && e.buttons === 0) arm(); },
        pointerleave: function (e) { if (e.pointerType !== "touch") hideMe(false); },
        pointerdown: function (e) {
          if (c.disabled) return;
          if (e.pointerType === "mouse") { hideMe(false); return; }
          press0 = { x: e.clientX, y: e.clientY, id: e.pointerId };
          trigger.dataset.pressing = "";
          setFuse("arming", c.longPress);
          pressTimer = setTimeout(function () {
            suppressClick = true;
            press0 = null;
            delete trigger.dataset.pressing;
            setFuse("idle");
            show(c, "cold");
          }, c.longPress);
        },
        pointermove: function (e) {
          var p = press0;
          if (p && p.id === e.pointerId && Math.hypot(e.clientX - p.x, e.clientY - p.y) > HOLD_SLOP) cancelPress();
        },
        pointerup: cancelPress,
        pointercancel: cancelPress,
        contextmenu: function (e) { if (press0) e.preventDefault(); },
        focus: function (e) { if (!c.disabled && e.target.matches && e.target.matches(":focus-visible")) show(c, "instant"); },
        blur: function () { hideMe(true); },
        keydown: function (e) { if (e.key === "Escape") hideMe(true); }
      };
      function clickCapture(e) {
        if (!suppressClick) return;
        suppressClick = false;
        e.preventDefault();
        e.stopPropagation();
      }
      Object.keys(h).forEach(function (k) { trigger.addEventListener(k, h[k]); });
      trigger.addEventListener("click", clickCapture, true);
      trigger.classList.add("warm-tooltip__trigger");
      set(topts);
      var handle = {
        set: set,
        hide: function () { hideMe(true); },
        remove: function () {
          hideMe(true);
          clearTimeout(pressTimer);
          Object.keys(h).forEach(function (k) { trigger.removeEventListener(k, h[k]); });
          trigger.removeEventListener("click", clickCapture, true);
          trigger.classList.remove("warm-tooltip__trigger");
          if (fuse) fuse.remove();
          tips = tips.filter(function (x) { return x !== handle; });
        }
      };
      tips.push(handle);
      return handle;
    }

    return {
      id: id,
      add: add,
      isWarm: isWarm,
      // close now and forget the warmth, so the next one waits again
      reset: function () {
        if (st.current) hide(st.current, true);
        st.warmUntil = -Infinity;
        clearTimeout(st.warmTimer);
        notify();
      },
      destroy: function () {
        tips.slice().forEach(function (t) { t.remove(); });
        clearTimeout(st.closeTimer); clearTimeout(st.leaveTimer); clearTimeout(st.warmTimer);
        document.removeEventListener("pointerdown", onOutside, true);
        teardown();
      }
    };
  }

  window.WarmTooltip = { group: group };
})();
