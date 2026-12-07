/* Fuse button: a plain-JS port of the FuseButton component from React Bits.
   Press it and the pill turns into Undo while a lit line burns down; the
   action runs when the fuse burns out (commitOn "fuseEnd") or at the press
   (commitOn "press", with Undo as the revert). Escape undoes while it burns.

   var fb = FuseButton({ label: "Delete", onCommit: fn, onUndo: fn });
   parent.appendChild(fb.el);
   fb.reset();   // back to idle without calling anything
*/
(function () {
  "use strict";

  var LINE = [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }];
  var OUTLINE = [{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }];
  var SIZES = {
    sm: { height: 36, font: 13, icon: 14, px: 16 },
    md: { height: 44, font: 14, icon: 15, px: 20 },
    lg: { height: 52, font: 15, icon: 17, px: 24 }
  };
  var ICONS = {
    trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l.9 11.6A2 2 0 0 0 8.9 20.5h6.2a2 2 0 0 0 2-1.9L18 7"/><path d="M9 7V4.8c0-.4.4-.8.8-.8h4.4c.4 0 .8.4.8.8V7"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1.2"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/>',
    undo: '<path d="M8.5 13.5 4 9l4.5-4.5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    tick: '<path d="m5 12.5 4.5 4.5L19 7.5"/>'
  };
  var DEFAULTS = {
    label: "Archive", undoLabel: "Undo", doneLabel: "Archived", icon: "archive",
    color: "#f5f5f5", background: "#27272a", fuseColor: "#f5a524",
    size: "md", radius: 22, undoWindow: 4000, fuse: "outline", fuseThickness: 1.5,
    crossfadeMs: 200, commitOn: "press", pauseOnHover: true, settle: "reset",
    disabled: false, className: "", type: "button"
  };
  var uid = 0;

  function glyph(name, sw) {
    var s = document.createElement("span");
    s.className = "fuse-button__icon";
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + sw +
      '" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || ICONS.archive) + "</svg>";
    return s;
  }
  function face(tag, cls, icon, text) {
    var b = document.createElement(tag);
    b.className = "fuse-button__face " + cls;
    if (tag === "button") b.type = "button";
    b.appendChild(icon);
    var t = document.createElement("span");
    t.className = "fuse-button__text";
    t.textContent = text;
    b.appendChild(t);
    return b;
  }

  function FuseButton(opts) {
    var o = {}, k;
    for (k in DEFAULTS) o[k] = DEFAULTS[k];
    for (k in opts || {}) if (opts[k] !== undefined) o[k] = opts[k];
    var preset = SIZES[o.size] || SIZES.md;
    var phase = "idle", anim = null, lastInput = "pointer", disabled = !!o.disabled;
    var pause = { hover: false, hidden: false, canHoverPause: false };
    var statusId = "fuse-status-" + (++uid);

    var root = document.createElement("span");
    root.tabIndex = -1;
    root.className = "fuse-button" + (o.className ? " " + o.className : "");
    root.dataset.phase = "idle";
    root.dataset.fuse = o.fuse;
    var vars = {
      "--fb-ink": o.color, "--fb-bg": o.background, "--fb-fuse": o.fuseColor,
      "--fb-fuse-h": o.fuseThickness + "px", "--fb-radius": o.radius + "px", "--fb-fade": o.crossfadeMs + "ms",
      "--fb-h": preset.height + "px", "--fb-fs": preset.font + "px", "--fb-icon": preset.icon + "px", "--fb-px": preset.px + "px"
    };
    for (k in vars) root.style.setProperty(k, vars[k]);

    var idle = face("button", "fuse-button__idle", glyph(o.icon, 1.8), o.label);
    idle.type = o.type;
    idle.disabled = disabled;
    var undoIcon = glyph("undo", 2);
    undoIcon.classList.add("fuse-button__icon--undo");
    var undoBtn = face("button", "fuse-button__undo", undoIcon, o.undoLabel);
    undoBtn.setAttribute("aria-describedby", statusId);
    undoBtn.setAttribute("aria-keyshortcuts", "Escape");
    var settled = face("span", "fuse-button__settled", glyph("tick", 2.2), o.doneLabel);
    var status = document.createElement("span");
    status.className = "fuse-button__status";
    status.id = statusId;
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    var fuseEl;
    if (o.fuse === "outline") {
      var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "fuse-button__rim");
      svg.setAttribute("aria-hidden", "true");
      fuseEl = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      fuseEl.setAttribute("pathLength", "1");
      svg.appendChild(fuseEl);
    } else {
      fuseEl = document.createElement("i");
      fuseEl.className = "fuse-button__fuse";
      fuseEl.setAttribute("aria-hidden", "true");
      undoBtn.appendChild(fuseEl);
    }
    root.appendChild(idle);
    root.appendChild(undoBtn);
    root.appendChild(settled);
    if (svg) root.appendChild(svg);
    root.appendChild(status);

    function paint() {
      root.dataset.phase = phase;
      if (lastInput === "keyboard") root.dataset.instant = ""; else delete root.dataset.instant;
      if (phase === "settled") root.setAttribute("aria-disabled", "true"); else root.removeAttribute("aria-disabled");
      idle.inert = phase !== "idle";
      undoBtn.inert = phase !== "armed";
      settled.inert = phase !== "settled";
      status.textContent = phase === "idle" ? "" : o.doneLabel;
    }
    function go(next) {
      var inside = root.contains(document.activeElement);
      phase = next;
      paint();
      if (phase === "armed") undoBtn.focus({ preventScroll: true });
      else if (inside) (phase === "idle" ? idle : root).focus({ preventScroll: true });
      if (o.onPhaseChange) o.onPhaseChange(next);
    }
    function syncPlayState() {
      if (!anim) return;
      if (pause.hover || pause.hidden) { if (anim.playState === "running") anim.pause(); }
      else if (anim.playState === "paused") anim.play();
    }
    function light() {
      if (anim) anim.cancel();
      var a = fuseEl.animate(o.fuse === "outline" ? OUTLINE : LINE, { duration: o.undoWindow, easing: "linear", fill: "forwards" });
      a.onfinish = function () {
        anim = null;
        a.cancel();   // the rim is hidden again once it is idle
        if (o.onFuseEnd) o.onFuseEnd();
        if (o.commitOn === "fuseEnd" && o.onCommit) o.onCommit("fuseEnd");
        lastInput = "pointer";
        go(o.settle === "stay" ? "settled" : "idle");
      };
      anim = a;
      syncPlayState();
    }
    function arm() {
      if (disabled || phase !== "idle") return;
      if (o.beforeArm && o.beforeArm() === false) return;
      light();
      pause.canHoverPause = false;
      pause.hover = false;
      if (o.commitOn === "press" && o.onCommit) o.onCommit("press");
      go("armed");
    }
    function undo() {
      if (phase !== "armed") return;
      if (anim) { anim.onfinish = null; anim.cancel(); anim = null; }
      if (o.onUndo) o.onUndo();
      go("idle");
    }
    // ends the burn now, as if it had burned out
    function finish() {
      if (phase === "armed" && anim) anim.finish();
    }
    // back to idle without calling anything
    function reset() {
      if (anim) { anim.onfinish = null; anim.cancel(); anim = null; }
      lastInput = "keyboard";
      phase = "idle";
      paint();
      lastInput = "pointer";
    }

    idle.addEventListener("click", arm);
    undoBtn.addEventListener("click", undo);
    root.addEventListener("pointerdown", function (e) {
      lastInput = "pointer";
      if (e.button === 0 && (phase === "armed" || (phase === "idle" && !disabled))) root.dataset.pressed = "";
    });
    function release() { delete root.dataset.pressed; }
    root.addEventListener("pointerup", release);
    root.addEventListener("pointercancel", release);
    root.addEventListener("pointerenter", function (e) {
      if (o.pauseOnHover && e.pointerType === "mouse" && pause.canHoverPause) { pause.hover = true; syncPlayState(); }
    });
    root.addEventListener("pointerleave", function (e) {
      release();
      if (e.pointerType !== "mouse") return;
      pause.canHoverPause = true;
      pause.hover = false;
      syncPlayState();
    });
    root.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") lastInput = "keyboard";
      if (e.key === "Escape" && phase === "armed") {
        e.preventDefault();
        e.stopPropagation();
        lastInput = "keyboard";
        undo();
      }
    });
    function onVisibility() { pause.hidden = document.hidden; syncPlayState(); }
    document.addEventListener("visibilitychange", onVisibility);

    paint();
    return {
      el: root,
      idleButton: idle,
      phase: function () { return phase; },
      arm: arm, undo: undo, finish: finish, reset: reset,
      setDisabled: function (v) { disabled = !!v; idle.disabled = disabled; },
      destroy: function () { reset(); document.removeEventListener("visibilitychange", onVisibility); }
    };
  }

  window.FuseButton = FuseButton;
})();
