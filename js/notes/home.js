/* =====================================================================
   Komorebi — Study Notes · Home tab
   Undo and redo, the clipboard, fonts, character formatting, colours,
   paragraph styles, lists, alignment, indentation and spacing, clearing
   formatting, the format painter and note tags.
   ===================================================================== */
(function () {
  "use strict";

  var NB = window.NB;
  if (!NB || !NB.ui) return;
  var ui = NB.ui, el = NB.el, $$ = NB.$$, doc = NB.doc;
  var prefs = NB.prefs;

  /* ---------- reading the formatting at the selection ---------- */
  function caretEl() {
    var n = NB.selNode();
    if (!n || !NB.inDoc(n)) n = doc.firstElementChild || doc;
    return n.nodeType === 1 ? n : n.parentNode;
  }
  function liveInDoc() {
    var s = window.getSelection();
    return s.rangeCount && NB.inDoc(s.getRangeAt(0).commonAncestorContainer);
  }
  function decoOf(n, what) {
    for (var x = n; x && x !== doc.parentNode; x = x.parentNode) {
      if (x.nodeType === 1 && (getComputedStyle(x).textDecorationLine || "").indexOf(what) >= 0) return true;
      if (x === doc) break;
    }
    return false;
  }
  function state(cmd) {
    if (!NB.loaded) return false;
    if (liveInDoc()) { try { return document.queryCommandState(cmd); } catch (e) { /* fall through */ } }
    var n = caretEl(), cs = getComputedStyle(n);
    if (cmd === "bold") return +cs.fontWeight >= 600;
    if (cmd === "italic") return cs.fontStyle === "italic";
    if (cmd === "underline") return decoOf(n, "underline");
    if (cmd === "strikeThrough") return decoOf(n, "line-through");
    if (cmd === "superscript") return !!NB.closestIn(n, "sup");
    if (cmd === "subscript") return !!NB.closestIn(n, "sub");
    return false;
  }
  function blockAt() {
    return NB.closestIn(caretEl(), "li, p, h2, h3, h4, blockquote, pre, td, th, div, figure") || null;
  }

  /* ---------- history ---------- */
  ui.tool("home", "history", { id: "undo", label: "Undo", icon: "undo", keys: "Mod+Z", prio: 1, run: NB.undo, disabled: function () { return !NB.canUndo(); } });
  ui.tool("home", "history", { id: "redo", label: "Redo", icon: "redo", keys: MACish("Mod+Shift+Z", "Mod+Y"), prio: 1, run: NB.redo, disabled: function () { return !NB.canRedo(); } });
  ui.shortcut(["Mod+Shift+Z", "Mod+Y"], NB.redo);
  function MACish(mac, other) { return ui.MAC ? mac : other; }

  /* ---------- clipboard ---------- */
  function clip(cmd) {
    NB.restore();
    if (cmd === "cut") NB.checkpoint();
    var ok = false;
    try { ok = document.execCommand(cmd); } catch (e) { ok = false; }
    if (!ok) NB.toast("Your browser didn't allow that from a button. Use " + ui.keyText(cmd === "cut" ? "Mod+X" : "Mod+C") + " instead.");
    else if (cmd === "cut") NB.afterEdit();
  }
  function paste(plain) {
    NB.restore();
    var cb = navigator.clipboard;
    var help = "Your browser didn't allow reading the clipboard. Press " + ui.keyText(plain ? "Mod+Shift+V" : "Mod+V") + " to paste.";
    if (!cb) { NB.toast(help); return; }
    if (plain || !cb.read) {
      cb.readText().then(function (t) { if (t) NB.pasteData({ text: t }); }, function () { NB.toast(help); });
      return;
    }
    cb.read().then(function (items) {
      var files = [], html = null, text = null, jobs = [];
      items.forEach(function (item) {
        item.types.forEach(function (type) {
          if (/^image\//.test(type)) jobs.push(item.getType(type).then(function (b) { files.push(new File([b], "Pasted image." + type.split("/")[1], { type: type })); }));
          else if (type === "text/html") jobs.push(item.getType(type).then(function (b) { return b.text(); }).then(function (t) { html = t; }));
          else if (type === "text/plain") jobs.push(item.getType(type).then(function (b) { return b.text(); }).then(function (t) { text = t; }));
        });
      });
      return Promise.all(jobs).then(function () {
        if (!files.length && !html && !text) { NB.toast("The clipboard is empty."); return; }
        NB.pasteData({ files: files.slice(0, 1), html: files.length ? null : html, text: text });
      });
    }).catch(function () { NB.toast(help); });
  }
  ui.tool("home", "clipboard", {
    id: "paste", label: "Paste", icon: "paste", type: "split", prio: 2, keys: "Mod+V", noShortcut: true,
    run: function () { paste(false); },
    menu: function () {
      return [
        { label: "Paste", icon: "paste", keys: "Mod+V", run: function () { paste(false); } },
        { label: "Paste as plain text", icon: "type", keys: "Mod+Shift+V", run: function () { paste(true); } },
        { note: "Your browser may ask to allow reading the clipboard." }
      ];
    }
  });
  ui.tool("home", "clipboard", { id: "cut", label: "Cut", icon: "cut", keys: "Mod+X", noShortcut: true, prio: 3, run: function () { clip("cut"); } });
  ui.tool("home", "clipboard", { id: "copy", label: "Copy", icon: "copy", keys: "Mod+C", noShortcut: true, prio: 3, run: function () { clip("copy"); } });

  /* ---------- format painter: copy the look of the selection, then select text to apply it ---------- */
  var painter = null;   // { look, keep }
  function lookAt() {
    var n = caretEl(), cs = getComputedStyle(n);
    var bg = "transparent";
    for (var x = n; x && x !== doc; x = x.parentNode) {
      var b = getComputedStyle(x).backgroundColor;
      if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b)) { bg = b; break; }
    }
    return {
      bold: state("bold"), italic: state("italic"), underline: state("underline"), strikeThrough: state("strikeThrough"),
      superscript: state("superscript"), subscript: state("subscript"),
      color: cs.color, bg: bg, font: cs.fontFamily, size: Math.round(parseFloat(cs.fontSize))
    };
  }
  function armPainter(keep) {
    if (painter) { disarm(); return; }
    painter = { look: lookAt(), keep: !!keep };
    doc.classList.add("is-painting");
    NB.toast("Select the text to format" + (keep ? ". Press Esc when you're done." : " (Esc to cancel)."));
    ui.refresh();
  }
  function disarm() { painter = null; doc.classList.remove("is-painting"); ui.refresh(); }
  function paint() {
    var s = window.getSelection();
    if (!s.rangeCount) return;
    if (s.isCollapsed && s.modify) { s.modify("move", "backward", "word"); s.modify("extend", "forward", "word"); }
    if (s.isCollapsed) return;
    var L = painter.look;
    NB.checkpoint();
    NB.savedRange = s.getRangeAt(0).cloneRange();
    document.execCommand("styleWithCSS", false, true);
    ["bold", "italic", "underline", "strikeThrough", "superscript", "subscript"].forEach(function (c) {
      var on = false;
      try { on = document.queryCommandState(c); } catch (e) { /* ignore */ }
      if (on !== L[c]) document.execCommand(c);
    });
    document.execCommand("foreColor", false, L.color);
    document.execCommand("hiliteColor", false, L.bg);
    document.execCommand("fontName", false, L.font);
    sizeSelection(L.size);
    $$('[style*="background-color: transparent"]', doc).forEach(function (n) { n.style.removeProperty("background-color"); if (!n.getAttribute("style")) n.removeAttribute("style"); });
    NB.afterEdit();
    if (!painter.keep) disarm();
  }
  function sizeSelection(px) {
    document.execCommand("fontSize", false, "7");
    $$('[style*="xxx-large"]', doc).forEach(function (n) { n.style.fontSize = px + "px"; });
    $$('font[size="7"]', doc).forEach(function (f) {
      var span = el("span");
      span.style.fontSize = px + "px";
      while (f.firstChild) span.appendChild(f.firstChild);
      f.replaceWith(span);
    });
  }
  doc.addEventListener("mouseup", function () { if (painter) setTimeout(function () { if (painter) paint(); }, 0); });
  doc.addEventListener("keydown", function (e) { if (painter && e.key === "Escape") { e.preventDefault(); disarm(); } });
  NB.on("load", function () { if (painter) disarm(); });
  var painterTool = ui.tool("home", "clipboard", {
    id: "painter", label: "Format painter", icon: "painter", type: "toggle", keys: "Mod+Shift+C", prio: 3,
    hint: "Double-click to keep it on",
    run: function () { armPainter(false); }, pressed: function () { return !!painter; }
  });
  document.addEventListener("dblclick", function (e) {
    var b = e.target.closest && e.target.closest('[data-tool="painter"]');
    if (b && NB.loaded) { if (painter) disarm(); armPainter(true); }
  });

  /* ---------- font and size ---------- */
  var FONT_LABELS = NB.FONT_LABELS;
  ui.tool("home", "font", {
    id: "font", label: "Font", type: "select", width: 104, prio: 2,
    value: function () {
      var f = getComputedStyle(caretEl()).fontFamily, k = NB.familyKey(f);
      return k ? FONT_LABELS[k] : f.split(",")[0].replace(/["']/g, "");
    },
    valueStyle: function () { return { fontFamily: getComputedStyle(caretEl()).fontFamily }; },
    menu: function () {
      var curKey = NB.familyKey(getComputedStyle(caretEl()).fontFamily);
      var items = [];
      NB.FONT_GROUPS.forEach(function (g) {
        items.push({ header: g[0] });
        g[1].forEach(function (k) {
          items.push({ label: FONT_LABELS[k], font: NB.FONTS[k], checked: k === curKey, run: function () { NB.applyFont(k); } });
        });
      });
      return items;
    }
  });
  var SIZES = [10, 12, 13, 14, 15, 16, 18, 20, 24, 28, 32, 40, 48];
  function curSize() { return Math.round(parseFloat(getComputedStyle(caretEl()).fontSize)); }
  function setSize(px) {
    px = Math.max(8, Math.min(96, Math.round(+px)));
    if (!px) return;
    NB.applySize(px);
  }
  var sizeTool = ui.tool("home", "font", {
    id: "size", label: "Font size", type: "custom", prio: 1,
    render: function () {
      var input = el("input", { type: "text", inputmode: "numeric", class: "nb-rsize__in", "aria-label": "Font size", "data-tip": "Font size", maxlength: "2", autocomplete: "off" });
      var caret = el("button", { type: "button", class: "nb-rb nb-rb--caret", "aria-label": "Font sizes", "data-tip": "Font sizes", "aria-haspopup": "menu", "aria-expanded": "false" }, [ui.icon("caret")]);
      var wrap = el("span", { class: "nb-rsize" }, [input, caret]);
      input.addEventListener("focus", function () { input.select(); });
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); setSize(input.value); }
        else if (e.key === "Escape") { e.preventDefault(); NB.restore(); }
        else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          var v = +input.value || curSize(), list = e.key === "ArrowUp" ? SIZES.filter(function (s) { return s > v; }) : SIZES.filter(function (s) { return s < v; }).reverse();
          if (list.length) { input.value = list[0]; setSize(list[0]); input.focus(); }
        }
      });
      input.addEventListener("change", function () { if (document.activeElement === input) return; setSize(input.value); });
      caret.addEventListener("click", function (e) { ui.openToolMenu(sizeTool, caret, e.detail === 0); });
      return wrap;
    },
    update: function (node, off) {
      var input = node.firstChild;
      input.disabled = off;
      node.lastChild.disabled = off;
      if (document.activeElement !== input) input.value = off ? "" : curSize();
    },
    menu: function () {
      var c = curSize();
      return SIZES.map(function (s) { return { label: String(s), checked: s === c, run: function () { setSize(s); } }; });
    }
  });
  ui.shortcut("Mod+Shift+.", function () { var c = curSize(), n = SIZES.filter(function (s) { return s > c; })[0]; if (n) setSize(n); });
  ui.shortcut("Mod+Shift+,", function () { var c = curSize(), n = SIZES.filter(function (s) { return s < c; }).pop(); if (n) setSize(n); });

  /* ---------- character formatting ---------- */
  [
    ["bold", "Bold", "Mod+B", { text: "B", textStyle: "font-weight:700" }],
    ["italic", "Italic", "Mod+I", { text: "I", textStyle: "font-style:italic" }],
    ["underline", "Underline", "Mod+U", { text: "U", textStyle: "text-decoration:underline;text-underline-offset:2px" }],
    ["strikeThrough", "Strikethrough", "Mod+Shift+X", { icon: "strike", prio: 2 }],
    ["superscript", "Superscript", "Mod+Shift+=", { icon: "sup", prio: 3 }],
    ["subscript", "Subscript", "Mod+=", { icon: "sub", prio: 3 }]
  ].forEach(function (d) {
    var def = { id: d[0], label: d[1], keys: d[2], type: "toggle", prio: 1, run: function () { NB.exec(d[0]); }, pressed: function () { return state(d[0]); } };
    Object.keys(d[3]).forEach(function (k) { def[k] = d[3][k]; });
    ui.tool("home", "chars", def);
  });

  /* ---------- colours ---------- */
  var TEXT_COLOURS = [["#3f3836", "Charcoal"], ["#8a7c72", "Taupe"], ["#b9746d", "Rose"], ["#a1463c", "Brick"], ["#c0703f", "Terracotta"],
    ["#a7832a", "Mustard"], ["#5e7a4f", "Sage"], ["#3f7a78", "Teal"], ["#4b6a8f", "Slate blue"], ["#7a5a8c", "Plum"]];
  var HL_COLOURS = [["#f8e7a2", "Yellow"], ["#f6d5cf", "Blush"], ["#dfe6cf", "Sage"], ["#d8e4ef", "Blue"], ["#e6dcef", "Lavender"],
    ["#f9dcc0", "Peach"], ["#d6ede4", "Mint"], ["#e7e2dc", "Stone"]];
  prefs.fontColor = prefs.fontColor || "#b9746d";
  prefs.hlColor = prefs.hlColor || "#f8e7a2";
  ui.tool("home", "colour", {
    id: "fontColor", label: "Font colour", icon: "fontColor", type: "split", prio: 2, menuLabel: "Font colours",
    bar: function () { return prefs.fontColor; },
    run: function () { NB.fontColor(prefs.fontColor); },
    menu: function (close) {
      return ui.swatches({
        colors: TEXT_COLOURS, current: prefs.fontColor, none: "Automatic", noneValue: "auto", label: "Font colours",
        pick: function (c) { close(); if (c !== "auto") { prefs.fontColor = c; NB.savePrefs(); } NB.fontColor(c); ui.refresh(); }
      });
    }
  });
  ui.tool("home", "colour", {
    id: "highlight", label: "Highlight", icon: "highlight", type: "split", prio: 1, keys: "Mod+Alt+H", menuLabel: "Highlight colours",
    bar: function () { return prefs.hlColor; },
    run: function () { NB.highlight(prefs.hlColor); },
    menu: function (close) {
      return ui.swatches({
        colors: HL_COLOURS, current: prefs.hlColor, none: "No highlight", label: "Highlight colours",
        pick: function (c) { close(); if (c !== "none") { prefs.hlColor = c; NB.savePrefs(); } NB.highlight(c); ui.refresh(); }
      });
    }
  });

  /* ---------- paragraph styles ---------- */
  var STYLES = [
    { tag: "p", label: "Normal", keys: "Mod+Alt+0", style: {} },
    { tag: "h2", label: "Heading 1", keys: "Mod+Alt+1", style: { fontSize: "17px", fontWeight: "600" } },
    { tag: "h3", label: "Heading 2", keys: "Mod+Alt+2", style: { fontSize: "13px", fontWeight: "600", background: "var(--sage-pale)", color: "var(--sage-ink)", padding: "0 8px", borderRadius: "999px" } },
    { tag: "h4", label: "Heading 3", keys: "Mod+Alt+3", style: { fontWeight: "600" } },
    { tag: "blockquote", label: "Quote", keys: "Mod+Alt+Q", style: { fontStyle: "italic", borderLeft: "3px solid var(--blush-deep)", paddingLeft: "8px" } }
  ];
  function curStyle() {
    var b = NB.closestIn(caretEl(), "h2, h3, h4, blockquote");
    return b ? b.tagName.toLowerCase() : "p";
  }
  function setStyle(tag) {
    NB.exec("formatBlock", "<" + tag + ">");
  }
  ui.tool("home", "styles", {
    id: "styles", label: "Styles", type: "select", width: 98, prio: 1,
    value: function () { var t = curStyle(); return STYLES.filter(function (s) { return s.tag === t; })[0].label; },
    menu: function () {
      var t = curStyle();
      return STYLES.map(function (s) { return { label: s.label, keys: s.keys, style: s.style, checked: s.tag === t, run: function () { setStyle(s.tag); } }; });
    }
  });
  STYLES.forEach(function (s) { ui.shortcut(s.keys, function () { setStyle(s.tag); }); });

  /* ---------- lists ---------- */
  function listKind() {
    var li = NB.closestIn(caretEl(), "li");
    return li ? NB.kindOf(li.parentNode) : null;
  }
  function listStyle(type) {
    var li = NB.closestIn(caretEl(), "li");
    if (!li) return;
    NB.checkpoint();
    li.parentNode.style.listStyleType = type;
    NB.afterEdit();
  }
  function listMenu(kind, styles) {
    return function () {
      var li = NB.closestIn(caretEl(), "li"), cur = li && NB.kindOf(li.parentNode) === kind ? (li.parentNode.style.listStyleType || styles[0][0]) : null;
      return styles.map(function (s) {
        return { label: s[1], checked: cur === s[0], run: function () { if (listKind() !== kind) NB.setList(kind); listStyle(s[0]); } };
      });
    };
  }
  ui.tool("home", "lists", {
    id: "bullets", label: "Bullets", icon: "bullets", type: "split", keys: "Mod+Shift+8", prio: 1, menuLabel: "Bullet styles",
    run: function () { NB.setList("ul"); }, pressed: function () { return listKind() === "ul"; },
    menu: listMenu("ul", [["disc", "● Filled"], ["circle", "○ Hollow"], ["square", "■ Square"]])
  });
  ui.tool("home", "lists", {
    id: "numbered", label: "Numbering", icon: "numbered", type: "split", keys: "Mod+Shift+7", prio: 1, menuLabel: "Numbering styles",
    run: function () { NB.setList("ol"); }, pressed: function () { return listKind() === "ol"; },
    menu: listMenu("ol", [["decimal", "1. 2. 3."], ["lower-alpha", "a. b. c."], ["upper-alpha", "A. B. C."], ["lower-roman", "i. ii. iii."], ["upper-roman", "I. II. III."]])
  });
  ui.tool("home", "lists", {
    id: "checklist", label: "Checklist", icon: "checklist", type: "toggle", keys: "Mod+Shift+9", prio: 1,
    run: function () { NB.setList("check"); }, pressed: function () { return listKind() === "check"; }
  });

  /* ---------- automatic lists: "- " or "* " starts bullets, "1. " numbering, "[] " a checklist ---------- */
  var AUTO = [
    [/^[-*•\u2013]$/, "ul", null],
    [/^\[ ?\]$/, "check", null],
    [/^(\d{1,3})[.)]$/, "ol", "decimal"],
    [/^a[.)]$/, "ol", "lower-alpha"],
    [/^A[.)]$/, "ol", "upper-alpha"],
    [/^i[.)]$/, "ol", "lower-roman"],
    [/^I[.)]$/, "ol", "upper-roman"]
  ];
  doc.addEventListener("input", function (e) {
    if (e.inputType !== "insertText" || (e.data !== " " && e.data !== "\u00a0") || NB.prefs.autoLists === false) return;
    var s = window.getSelection();
    if (!s.rangeCount || !s.isCollapsed) return;
    var r = s.getRangeAt(0), node = r.startContainer;
    if (node.nodeType !== 3) return;
    // only at the start of a plain paragraph (also inside a table cell, text box or callout)
    var block = NB.closestIn(node, "p, li, h2, h3, h4, blockquote, pre, figcaption");
    if (!block || block.nodeName !== "P" || NB.closestIn(block, "li, pre, figure")) return;
    var before = document.createRange();
    before.setStart(block, 0);
    before.setEnd(r.startContainer, r.startOffset);
    var typed = before.toString();
    if (!/^\S{1,4}[ \u00a0]$/.test(typed)) return;
    var mark = typed.slice(0, -1), rule = AUTO.filter(function (x) { return x[0].test(mark); })[0];
    if (!rule) return;
    NB.checkpoint();                       // undo brings back the "- " as typed
    before.deleteContents();
    if (!block.textContent && !block.querySelector("img, br")) block.appendChild(document.createElement("br"));
    var nr = document.createRange();
    nr.setStart(block, 0);
    nr.collapse(true);
    s.removeAllRanges();
    s.addRange(nr);
    NB.setList(rule[1], true);
    var li = NB.closestIn(window.getSelection().anchorNode, "li");
    if (li && rule[2]) {
      var list = li.parentNode;
      if (rule[2] !== "decimal") list.style.listStyleType = rule[2];
      var n = parseInt(mark, 10);
      if (rule[2] === "decimal" && n > 1 && list.firstElementChild === li) list.setAttribute("start", String(n));
    }
    NB.afterEdit();
    ui.refresh();
  });

  /* ---------- the List tab: shows while the caret is in a list ---------- */
  function curLi() { return NB.closestIn(caretEl(), "li"); }
  function curList() { var li = curLi(); return li ? li.parentNode : null; }
  function keepCaret(fn) {
    var r = NB.restore(), sc = r.startContainer, so = r.startOffset;
    NB.checkpoint();
    fn();
    if (doc.contains(sc)) { var nr = document.createRange(); nr.setStart(sc, Math.min(so, sc.nodeType === 3 ? sc.length : sc.childNodes.length)); nr.collapse(true); var s = window.getSelection(); s.removeAllRanges(); s.addRange(nr); }
    NB.afterEdit();
    ui.refresh();
  }
  ui.tab("list", "List", { when: function () { return !!NB.loaded && !!curLi(); }, parent: "home" });
  ui.tool("list", "kind", { id: "listBullets", label: "Bullets", icon: "bullets", type: "toggle", prio: 1, run: function () { if (listKind() !== "ul") NB.setList("ul"); }, pressed: function () { return listKind() === "ul"; } });
  ui.tool("list", "kind", { id: "listNumbers", label: "Numbering", icon: "numbered", type: "toggle", prio: 1, run: function () { if (listKind() !== "ol") NB.setList("ol"); }, pressed: function () { return listKind() === "ol"; } });
  ui.tool("list", "kind", { id: "listCheck", label: "Checklist", icon: "checklist", type: "toggle", prio: 1, run: function () { if (listKind() !== "check") NB.setList("check"); }, pressed: function () { return listKind() === "check"; } });
  ui.tool("list", "kind", {
    id: "listStyle", label: "List style", icon: "styles", type: "menu", prio: 1,
    menu: function () {
      var k = listKind();
      if (k === "check") return [{ note: "Checklists use tick boxes. Switch to bullets or numbering for other styles." }];
      var styles = k === "ol" ? [["decimal", "1. 2. 3."], ["decimal-leading-zero", "01. 02. 03."], ["lower-alpha", "a. b. c."], ["upper-alpha", "A. B. C."], ["lower-roman", "i. ii. iii."], ["upper-roman", "I. II. III."]]
        : [["disc", "● Filled"], ["circle", "○ Hollow"], ["square", "■ Square"]];
      var cur = curList() && (curList().style.listStyleType || styles[0][0]);
      return styles.map(function (x) { return { label: x[1], checked: cur === x[0], run: function () { listStyle(x[0]); } }; });
    }
  });
  ui.tool("list", "level", { id: "listOut", label: "Decrease list level", icon: "outdent", keys: "Shift+Tab", noShortcut: true, prio: 1, run: function () { NB.exec("outdent"); } });
  ui.tool("list", "level", { id: "listIn", label: "Increase list level", icon: "indent", keys: "Tab", noShortcut: true, prio: 1, run: function () { NB.exec("indent"); } });
  function moveItem(dir) {
    var li = curLi();
    if (!li) return;
    var other = dir < 0 ? li.previousElementSibling : li.nextElementSibling;
    if (!other) return;
    keepCaret(function () { if (dir < 0) other.before(li); else other.after(li); });
  }
  ui.tool("list", "order", { id: "listUp", label: "Move item up", icon: "moveUp", keys: "Alt+Shift+ArrowUp", prio: 2, run: function () { moveItem(-1); }, disabled: function () { var li = curLi(); return !li || !li.previousElementSibling; } });
  ui.tool("list", "order", { id: "listDown", label: "Move item down", icon: "moveDown", keys: "Alt+Shift+ArrowDown", prio: 2, run: function () { moveItem(1); }, disabled: function () { var li = curLi(); return !li || !li.nextElementSibling; } });
  ui.tool("list", "order", {
    id: "listSort", label: "Sort items", icon: "sortAZ", type: "menu", prio: 3,
    menu: function () {
      function sort(dir) {
        var list = curList();
        if (!list) return;
        keepCaret(function () {
          Array.prototype.slice.call(list.children)
            .sort(function (a, b) { return dir * a.textContent.trim().localeCompare(b.textContent.trim(), undefined, { numeric: true, sensitivity: "base" }); })
            .forEach(function (li) { list.appendChild(li); });
        });
      }
      return [{ label: "A to Z", run: function () { sort(1); } }, { label: "Z to A", run: function () { sort(-1); } }];
    }
  });
  // numbering: start again at 1, carry on from the list above, or start at any number
  function prevOl(list) { var p = list.previousElementSibling; while (p && !p.textContent.trim() && p.nodeName === "P") p = p.previousElementSibling; return p && p.nodeName === "OL" && !p.classList.contains("checklist") ? p : null; }
  function splitAt(li) {
    var list = li.parentNode;
    if (list.firstElementChild === li) return list;
    var rest = list.cloneNode(false);
    rest.removeAttribute("start");
    while (li.nextSibling) rest.appendChild(li.nextSibling);
    rest.insertBefore(li, rest.firstChild);
    list.after(rest);
    return rest;
  }
  ui.tool("list", "numbering", {
    id: "listNumbering", label: "Numbering value", icon: "restart", type: "menu", prio: 2,
    disabled: function () { return listKind() !== "ol"; },
    menu: function () {
      var li = curLi(), list = curList();
      var input = el("input", { type: "number", min: "0", max: "9999", class: "nb-num-start__in", value: list && list.getAttribute("start") || "1", "aria-label": "Start at" });
      var set = el("button", { type: "button", class: "btn", text: "Set" });
      function setStart() {
        var n = parseInt(input.value, 10);
        if (!isFinite(n)) return;
        ui.closePopover();
        keepCaret(function () { var l = splitAt(curLi()); if (n === 1) l.removeAttribute("start"); else l.setAttribute("start", String(n)); });
      }
      set.addEventListener("click", setStart);
      input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); setStart(); } });
      return [
        { label: "Restart at 1", disabled: !li, run: function () { keepCaret(function () { splitAt(curLi()).removeAttribute("start"); }); } },
        {
          label: "Continue numbering", disabled: !list || !prevOl(list) || list.firstElementChild !== li, hint: list && prevOl(list) ? "from the list above" : "",
          run: function () {
            keepCaret(function () {
              var l = curList(), above = prevOl(l), between = above.nextElementSibling;
              while (between && between !== l) { var nx = between.nextElementSibling; if (!between.textContent.trim()) between.remove(); between = nx; }
              while (l.firstChild) above.appendChild(l.firstChild);
              l.remove();
            });
          }
        },
        { sep: true },
        { header: "Start at" },
        { node: el("div", { class: "nb-num-start" }, [input, set]) }
      ];
    }
  });
  ui.tool("list", "checks", {
    id: "listCheckAll", label: "Tick or untick all", icon: "checkAll", type: "menu", prio: 3,
    disabled: function () { return listKind() !== "check"; },
    menu: function () {
      function all(v) { var list = curList(); if (list) keepCaret(function () { Array.prototype.forEach.call(list.children, function (li) { li.setAttribute("data-checked", v); }); }); }
      return [{ label: "Tick all", run: function () { all("true"); } }, { label: "Untick all", run: function () { all("false"); } }];
    }
  });
  ui.tool("list", "remove", {
    id: "listRemove", label: "Turn into paragraphs", icon: "unlist", prio: 2,
    run: function () { var k = listKind(); if (k) NB.setList(k); }
  });

  /* ---------- alignment, indentation, line spacing ---------- */
  var ALIGN = [["left", "Align left", "alignLeft", "Mod+Shift+L", "justifyLeft"], ["center", "Centre", "alignCenter", "Mod+Shift+E", "justifyCenter"],
    ["right", "Align right", "alignRight", "Mod+Shift+R", "justifyRight"], ["justify", "Justify", "alignJustify", "Mod+Shift+J", "justifyFull"]];
  function curAlign() {
    var b = blockAt();
    var a = b ? getComputedStyle(b).textAlign : "left";
    return a === "start" ? "left" : a === "end" ? "right" : a;
  }
  ui.tool("home", "paragraph", {
    id: "align", label: "Alignment", icon: "alignLeft", type: "menu", prio: 2,
    iconFor: function () { var a = curAlign(); return (ALIGN.filter(function (x) { return x[0] === a; })[0] || ALIGN[0])[2]; },
    menu: function () {
      var a = curAlign();
      return ALIGN.map(function (x) { return { label: x[1], icon: x[2], keys: x[3], checked: a === x[0], run: function () { NB.exec(x[4]); } }; });
    }
  });
  ALIGN.forEach(function (x) { ui.shortcut(x[3], function () { NB.exec(x[4]); }); });

  var STEP = 28, MAX_INDENT = 8 * STEP;
  function indent(dir) {
    var r = NB.restore();
    if (NB.closestIn(r.startContainer, "li")) { NB.exec(dir > 0 ? "indent" : "outdent"); return; }
    NB.checkpoint();
    NB.selectedItems(NB.restore()).forEach(function (b) {
      if (b.nodeName === "LI" || b.nodeType !== 1) return;
      var m = (parseFloat(b.style.marginLeft) || 0) + dir * STEP;
      if (b.classList.contains("note-indent") && dir < 0) { b.classList.remove("note-indent"); if (!b.className) b.removeAttribute("class"); return; }
      m = Math.max(0, Math.min(MAX_INDENT, m));
      if (m) b.style.marginLeft = m + "px"; else b.style.removeProperty("margin-left");
      if (!b.getAttribute("style")) b.removeAttribute("style");
    });
    NB.afterEdit();
  }
  ui.tool("home", "paragraph", { id: "outdent", label: "Decrease indent", icon: "outdent", keys: "Mod+[", prio: 2, run: function () { indent(-1); } });
  ui.tool("home", "paragraph", { id: "indent", label: "Increase indent", icon: "indent", keys: "Mod+]", prio: 2, run: function () { indent(1); } });
  var SPACING = [["", "Default"], ["1", "1.0"], ["1.15", "1.15"], ["1.5", "1.5"], ["2", "2.0"], ["2.5", "2.5"]];
  function curSpacing() { var b = blockAt(); return b && b.style.lineHeight ? b.style.lineHeight : ""; }
  ui.tool("home", "paragraph", {
    id: "spacing", label: "Line spacing", icon: "spacing", type: "menu", prio: 3,
    menu: function () {
      var c = curSpacing();
      return SPACING.map(function (s) {
        return {
          label: s[1], checked: c === s[0], run: function () {
            NB.checkpoint();
            NB.selectedItems(NB.restore()).forEach(function (b) {
              if (b.nodeType !== 1) return;
              if (s[0]) b.style.lineHeight = s[0]; else b.style.removeProperty("line-height");
              if (!b.getAttribute("style")) b.removeAttribute("style");
            });
            NB.afterEdit();
          }
        };
      });
    }
  });

  /* ---------- paragraph spacing: room above and below each paragraph ---------- */
  var PARA = [["0pt", "None"], ["6pt", "6 pt"], ["12pt", "12 pt"], ["18pt", "18 pt"], ["24pt", "24 pt"]];
  function paraTarget(b) { return b && b.nodeType === 1 && b !== doc ? b : null; }
  function curPara(side) { var b = paraTarget(blockAt()); return b ? b.style[side === "top" ? "marginTop" : "marginBottom"] : ""; }
  function setPara(side, value) {
    NB.checkpoint();
    var prop = side === "top" ? "margin-top" : "margin-bottom";
    NB.selectedItems(NB.restore()).forEach(function (b) {
      if (!paraTarget(b)) return;
      if (value) b.style.setProperty(prop, value); else b.style.removeProperty(prop);
      if (!b.getAttribute("style")) b.removeAttribute("style");
    });
    NB.afterEdit();
  }
  ui.tool("home", "paragraph", {
    id: "paraSpacing", label: "Paragraph spacing", icon: "paraSpacing", type: "menu", prio: 2, hint: "Space before and after the paragraph",
    menu: function () {
      var top = curPara("top"), bottom = curPara("bottom");
      var items = [{ header: "Space before" }];
      PARA.forEach(function (p) { items.push({ label: p[1], checked: top === p[0], run: function () { setPara("top", p[0]); } }); });
      items.push({ sep: true }, { header: "Space after" });
      PARA.forEach(function (p) { items.push({ label: p[1], checked: bottom === p[0], run: function () { setPara("bottom", p[0]); } }); });
      items.push({ sep: true }, {
        label: "Default spacing", checked: !top && !bottom,
        run: function () { setPara("top", ""); setPara("bottom", ""); }
      });
      return items;
    }
  });

  /* ---------- clear formatting ---------- */
  function clearFormatting() {
    var r = NB.restore();
    NB.checkpoint();
    if (r.collapsed) {
      var b = NB.topBlock(r.startContainer);
      if (b) { var nr = document.createRange(); nr.selectNodeContents(b); var s = window.getSelection(); s.removeAllRanges(); s.addRange(nr); r = nr; }
    }
    document.execCommand("styleWithCSS", false, true);
    document.execCommand("removeFormat");
    var blocks = NB.selectedItems(window.getSelection().getRangeAt(0));
    blocks.forEach(function (b) {
      if (b.nodeType !== 1) return;
      ["text-align", "line-height", "margin-left", "margin-top", "margin-bottom"].forEach(function (p) { b.style.removeProperty(p); });
      if (!b.getAttribute("style")) b.removeAttribute("style");
    });
    if (blocks.some(function (b) { return /^(H2|H3|H4|BLOCKQUOTE)$/.test(b.nodeName); })) document.execCommand("formatBlock", false, "<p>");
    $$("span[data-caret]", doc).forEach(function (s) { s.removeAttribute("data-caret"); });
    NB.afterEdit();
  }
  ui.tool("home", "clear", { id: "clear", label: "Clear formatting", icon: "clear", keys: "Mod+\\", prio: 2, run: clearFormatting });

  /* ---------- note tags ---------- */
  var TAGS = [["todo", "To Do", "checklist"], ["important", "Important", "star"], ["question", "Question", "question"],
    ["remember", "Remember for later", "bookmark"], ["definition", "Definition", "definition"], ["idea", "Idea", "idea"]];
  function tagBlock() {
    var r = NB.restore();
    return NB.closestIn(r.startContainer, "li") || NB.topBlock(r.startContainer);
  }
  function toggleTag(kind) {
    var b = tagBlock();
    if (!b || b.nodeName === "FIGURE" || b.nodeName === "HR" || b.nodeName === "TABLE") { NB.toast("Put the cursor in a line of text to tag it."); return; }
    NB.checkpoint();
    var had = $$(":scope > .note-tag", b).filter(function (t) { return t.getAttribute("data-tag") === kind; })[0];
    if (had) had.remove();
    else {
      var t = el("span", { class: "note-tag", "data-tag": kind, contenteditable: "false", title: TAGS.filter(function (x) { return x[0] === kind; })[0][1] });
      if (kind === "todo") t.setAttribute("data-checked", "false");
      var first = b.firstChild;
      while (first && first.nodeType === 1 && first.classList.contains("note-tag")) first = first.nextSibling;
      b.insertBefore(t, first);
    }
    NB.afterEdit();
  }
  function tagsHere() {
    var n = NB.closestIn(caretEl(), "li") || NB.closestIn(caretEl(), "p, h2, h3, h4, blockquote, div");
    return n ? $$(":scope > .note-tag", n).map(function (t) { return t.getAttribute("data-tag"); }) : [];
  }
  ui.tool("home", "tags", {
    id: "tags", label: "Tags", icon: "tag", type: "menu", prio: 2,
    menu: function () {
      var here = tagsHere();
      var items = TAGS.map(function (t) { return { label: t[1], icon: t[2], checked: here.indexOf(t[0]) >= 0, run: function () { toggleTag(t[0]); } }; });
      items.push({ sep: true });
      items.push({
        label: "Remove tags from this line", icon: "x", disabled: !here.length, run: function () {
          var b = tagBlock();
          if (!b) return;
          NB.checkpoint();
          $$(":scope > .note-tag", b).forEach(function (t) { t.remove(); });
          NB.afterEdit();
        }
      });
      return items;
    }
  });
  // ticking a To Do tag
  doc.addEventListener("mousedown", function (e) {
    var t = e.target.closest && e.target.closest('.note-tag[data-tag="todo"]');
    if (!t || !NB.inDoc(t)) return;
    e.preventDefault();
    NB.checkpoint();
    t.setAttribute("data-checked", t.getAttribute("data-checked") === "true" ? "false" : "true");
    NB.markDirty();
  });

  NB.home = { state: state, caretEl: caretEl, TEXT_COLOURS: TEXT_COLOURS, HL_COLOURS: HL_COLOURS, painterTool: painterTool };
})();
