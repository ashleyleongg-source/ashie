/* =====================================================================
   Komorebi — Study Notes · Review tab
   Spelling and grammar (LanguageTool), Find and replace, Dictionary and
   Thesaurus (dictionaryapi.dev, Datamuse), Translate (MyMemory), Read
   aloud (the browser's speech), Comments, and Version history.
   The online services only receive text when you press their button, and
   each panel says which service it uses.
   ===================================================================== */
(function () {
  "use strict";

  var NB = window.NB;
  if (!NB || !NB.ui) return;
  var ui = NB.ui, el = NB.el, $ = NB.$, $$ = NB.$$, doc = NB.doc;
  var HL = window.CSS && CSS.highlights && window.Highlight ? CSS.highlights : null;

  /* ---------- the note's text, with a way back from a position to the DOM ---------- */
  // blocks are separated by a blank line, so matches never run across them
  function textMap(opts) {
    opts = opts || {};
    var segs = [], text = "", lastBlock = null;
    var w = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode;
        if (p.closest("[data-live], .note-eq, .note-tag, figure.note-drawing, figure.note-pdf, svg") || (opts.prose && p.closest("pre, code"))) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n;
    while ((n = w.nextNode())) {
      var block = n.parentNode.closest("p, li, h2, h3, h4, blockquote, pre, td, th, figcaption, div") || doc;
      if (lastBlock && block !== lastBlock) text += "\n\n";
      lastBlock = block;
      segs.push({ node: n, start: text.length });
      text += n.data;
    }
    return { text: text, segs: segs };
  }
  function pointOf(map, pos, end) {
    for (var i = map.segs.length - 1; i >= 0; i--) {
      var s = map.segs[i];
      if (pos > s.start || (pos === s.start && !end) || i === 0) {
        if (pos - s.start > s.node.data.length) return { node: s.node, offset: s.node.data.length };
        return { node: s.node, offset: Math.max(0, pos - s.start) };
      }
    }
    return null;
  }
  function rangeOf(map, a, b) {
    var p = pointOf(map, a, false), q = pointOf(map, b, true);
    if (!p || !q) return null;
    var r = document.createRange();
    try { r.setStart(p.node, p.offset); r.setEnd(q.node, q.offset); } catch (e) { return null; }
    return r;
  }
  function reveal(r) {
    var n = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentNode;
    if (n && n.scrollIntoView) n.scrollIntoView({ block: "center" });
  }
  function selectRange(r) {
    NB.savedRange = r.cloneRange();
    NB.restore();
    reveal(r);
  }
  function setHighlight(name, ranges) {
    if (!HL) return;
    if (!ranges || !ranges.length) { HL.delete(name); return; }
    var h = new Highlight();
    ranges.forEach(function (r) { h.add(r); });
    HL.set(name, h);
  }
  function wordAtCaret() {
    var r = NB.savedRange;
    if (!r || !NB.inDoc(r.commonAncestorContainer)) return "";
    var s = r.toString().trim();
    if (s) return s.split(/\s+/).slice(0, 4).join(" ");
    var n = r.startContainer;
    if (n.nodeType !== 3) return "";
    var before = n.data.slice(0, r.startOffset).match(/[\p{L}\p{N}'’-]*$/u)[0], after = n.data.slice(r.startOffset).match(/^[\p{L}\p{N}'’-]*/u)[0];
    return (before + after).replace(/^['’-]+|['’-]+$/g, "");
  }
  function status(text, cls) { return el("p", { class: "nb-side__status" + (cls ? " " + cls : ""), text: text }); }
  function source(text) { return el("p", { class: "nb-side__source", text: text }); }

  /* =====================================================================
     Spelling and grammar
     ===================================================================== */
  function spellingPanel() {
    ui.panel("spelling", "Spelling and grammar", function (body, st) {
      st.onclose = function () { setHighlight("nb-spell", null); };
      var list = el("div", { class: "nb-issues" });
      var lang = el("select", { "aria-label": "Language" });
      [["auto", "Detect the language"], ["en-GB", "English (UK)"], ["en-US", "English (US)"], ["en-AU", "English (Australia)"], ["de-DE", "German"], ["fr", "French"], ["es", "Spanish"], ["ja-JP", "Japanese"]].forEach(function (l) {
        lang.appendChild(el("option", { value: l[0], text: l[1], selected: (NB.prefs.spellLang || "auto") === l[0] }));
      });
      lang.addEventListener("change", function () { NB.prefs.spellLang = lang.value; NB.savePrefs(); });
      var go = ui.button("Check this page", check, "btn--primary");
      body.appendChild(el("p", { class: "nb-side__intro", text: "Checks the page for spelling and grammar. Your browser also underlines misspelt words as you type." }));
      body.appendChild(el("div", { class: "nb-side__row" }, [lang, go]));
      body.appendChild(list);
      body.appendChild(source("Sends this page's text to LanguageTool (languagetool.org) when you press Check. Up to 20,000 characters."));
      var map = null, issues = [];
      function check() {
        if (!NB.loaded) return;
        map = textMap({ prose: true });
        if (!map.text.trim()) { list.textContent = ""; list.appendChild(status("There's no text to check.")); return; }
        list.textContent = "";
        list.appendChild(status("Checking…"));
        go.disabled = true;
        var form = new URLSearchParams();
        form.set("text", map.text.slice(0, 20000));
        form.set("language", lang.value);
        if (lang.value === "auto") form.set("preferredVariants", "en-GB,de-DE,pt-PT");
        fetch("https://api.languagetool.org/v2/check", { method: "POST", body: form }).then(function (r) {
          if (!r.ok) throw new Error(r.status === 413 ? "The page is too long to check in one go." : "LanguageTool answered " + r.status + ".");
          return r.json();
        }).then(function (res) {
          issues = (res.matches || []).map(function (m) { return { at: m.offset, len: m.length, msg: m.message, kind: m.rule && m.rule.issueType, fixes: (m.replacements || []).slice(0, 5).map(function (x) { return x.value; }), was: map.text.substr(m.offset, m.length) }; });
          draw();
        }).catch(function (e) {
          list.textContent = "";
          list.appendChild(status(e.message && !/fetch/i.test(e.message) ? e.message : "Couldn't reach LanguageTool. Check your connection.", "is-error"));
        }).then(function () { go.disabled = false; });
      }
      function draw() {
        list.textContent = "";
        setHighlight("nb-spell", issues.map(function (i) { return rangeOf(map, i.at, i.at + i.len); }).filter(Boolean));
        if (!issues.length) { list.appendChild(status("No problems found.", "is-good")); return; }
        list.appendChild(status(issues.length + (issues.length === 1 ? " suggestion" : " suggestions")));
        issues.forEach(function (it, idx) {
          var ctxStart = Math.max(0, it.at - 30), ctxEnd = Math.min(map.text.length, it.at + it.len + 30);
          var card = el("div", { class: "nb-issue" + (it.kind === "misspelling" ? " is-spelling" : "") }, [
            el("p", { class: "nb-issue__msg", text: it.msg }),
            el("p", { class: "nb-issue__ctx" }, [(ctxStart ? "…" : "") + map.text.slice(ctxStart, it.at).replace(/\n+/g, " "), el("mark", { text: it.was }), map.text.slice(it.at + it.len, ctxEnd).replace(/\n+/g, " ") + (ctxEnd < map.text.length ? "…" : "")])
          ]);
          var fixes = el("div", { class: "nb-issue__fixes" });
          it.fixes.forEach(function (f) {
            var b = el("button", { type: "button", class: "nb-chip", text: f || "(remove)" });
            b.addEventListener("click", function () { apply(idx, f); });
            fixes.appendChild(b);
          });
          var ignore = el("button", { type: "button", class: "nb-link-btn nb-link-btn--quiet", text: "Ignore" });
          ignore.addEventListener("click", function () { issues.splice(idx, 1); draw(); });
          fixes.appendChild(ignore);
          card.appendChild(fixes);
          card.addEventListener("click", function (e) { if (e.target.closest("button")) return; var r = rangeOf(map, it.at, it.at + it.len); if (r) selectRange(r); });
          list.appendChild(card);
        });
      }
      function apply(idx, fix) {
        var it = issues[idx], r = rangeOf(map, it.at, it.at + it.len);
        if (!r || r.toString() !== it.was) { NB.toast("That text has changed since the check. Check again."); return; }
        selectRange(r);
        NB.exec("insertText", fix);
        issues.splice(idx, 1);
        var delta = fix.length - it.len;
        map = textMap({ prose: true });
        issues.forEach(function (o) { if (o.at > it.at) o.at += delta; });
        draw();
      }
    });
  }
  ui.tool("review", "proofing", { id: "spelling", label: "Spelling and grammar", icon: "spell", type: "toggle", prio: 1, run: spellingPanel, pressed: function () { return ui.panelOpen("spelling"); } });
  ui.tool("review", "proofing", {
    id: "spellUnderline", label: "Underline misspelt words", icon: "check", type: "toggle", prio: 3, always: true, hint: "Your browser's own spell checker",
    run: function () { NB.prefs.spellcheck = NB.prefs.spellcheck === false; NB.savePrefs(); applySpell(); }, pressed: function () { return NB.prefs.spellcheck !== false; }
  });
  function applySpell() { var on = NB.prefs.spellcheck !== false; doc.spellcheck = on; NB.titleEl.spellcheck = on; }
  applySpell();

  /* =====================================================================
     Find and replace
     ===================================================================== */
  var find = null;   // the open Find panel's state
  function findPanel(focusReplace) {
    if (ui.panelOpen("find") && find) { (focusReplace ? find.rep : find.q).focus(); find.q.select(); return; }
    ui.panel("find", "Find and replace", function (body, state) {
      var q = el("input", { type: "search", placeholder: "Find in this page", "aria-label": "Find", autocomplete: "off" });
      var rep = el("input", { type: "text", placeholder: "Replace with", "aria-label": "Replace with", autocomplete: "off" });
      var count = el("span", { class: "nb-find__count", "aria-live": "polite" });
      var caseBox = el("input", { type: "checkbox" }), wordBox = el("input", { type: "checkbox" });
      var prev = el("button", { type: "button", class: "nb-rb", "aria-label": "Previous match", "data-tip": "Previous", "data-keys": ui.keyText("Shift+Enter") }, [ui.icon("caret")]);
      var next = el("button", { type: "button", class: "nb-rb", "aria-label": "Next match", "data-tip": "Next", "data-keys": "Enter" }, [ui.icon("caret")]);
      prev.classList.add("nb-rb--up");
      var one = ui.button("Replace", replaceOne), all = ui.button("Replace all", replaceAll);
      body.appendChild(el("div", { class: "nb-find__row" }, [q, prev, next]));
      body.appendChild(el("div", { class: "nb-find__opts" }, [el("label", { class: "nb-check" }, [caseBox, " Match case"]), el("label", { class: "nb-check" }, [wordBox, " Whole words"]), count]));
      body.appendChild(el("div", { class: "nb-find__row" }, [rep]));
      body.appendChild(el("div", { class: "nb-side__row" }, [one, all]));
      var map = null, hits = [], cur = -1;
      function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
      function run(keepPos) {
        var term = q.value;
        map = textMap();
        hits = [];
        if (term) {
          var re = new RegExp((wordBox.checked ? "(?<![\\p{L}\\p{N}_])" : "") + esc(term) + (wordBox.checked ? "(?![\\p{L}\\p{N}_])" : ""), "gu" + (caseBox.checked ? "" : "i")), m;
          while ((m = re.exec(map.text))) { hits.push({ a: m.index, b: m.index + m[0].length }); if (!m[0].length) re.lastIndex++; }
        }
        if (!keepPos || cur >= hits.length) cur = hits.length ? 0 : -1;
        show(false);
      }
      function show(scroll) {
        count.textContent = !q.value ? "" : hits.length ? (cur + 1) + " of " + hits.length : "No matches";
        var ranges = hits.map(function (h) { return rangeOf(map, h.a, h.b); });
        setHighlight("nb-find", ranges.filter(Boolean));
        setHighlight("nb-find-current", cur >= 0 && ranges[cur] ? [ranges[cur]] : null);
        one.disabled = all.disabled = prev.disabled = next.disabled = !hits.length;
        if (cur >= 0 && ranges[cur]) {
          NB.savedRange = ranges[cur].cloneRange();
          if (scroll || !HL) { reveal(ranges[cur]); if (!HL) NB.restore(); }
        }
      }
      function go(d) { if (!hits.length) return; cur = (cur + d + hits.length) % hits.length; show(true); }
      function replaceOne() {
        if (cur < 0) return;
        var r = rangeOf(map, hits[cur].a, hits[cur].b);
        if (!r) return;
        NB.savedRange = r;
        NB.exec("insertText", rep.value);
        run(true);
        show(true);
        rep.focus();
      }
      function replaceAll() {
        if (!hits.length) return;
        var n = hits.length;
        NB.checkpoint();
        hits.slice().reverse().forEach(function (h) {
          var r = rangeOf(map, h.a, h.b);
          if (!r) return;
          r.deleteContents();
          if (rep.value) r.insertNode(document.createTextNode(rep.value));
        });
        doc.normalize();
        NB.markDirty();
        run();
        NB.toast("Replaced " + n + (n === 1 ? " match." : " matches."));
      }
      q.addEventListener("input", function () { run(); show(true); });
      caseBox.addEventListener("change", function () { run(); show(true); });
      wordBox.addEventListener("change", function () { run(); show(true); });
      q.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(e.shiftKey ? -1 : 1); } });
      rep.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); replaceOne(); } });
      prev.addEventListener("click", function () { go(-1); });
      next.addEventListener("click", function () { go(1); });
      var sel = NB.savedRange && NB.inDoc(NB.savedRange.commonAncestorContainer) ? NB.savedRange.toString() : "";
      if (sel && sel.length < 80 && sel.indexOf("\n") < 0) q.value = sel;
      find = { q: q, rep: rep, run: run };
      state.onclose = function () { find = null; setHighlight("nb-find", null); setHighlight("nb-find-current", null); };
      run();
      setTimeout(function () { (focusReplace ? rep : q).focus(); q.select(); }, 0);
    }, { toggle: false });
  }
  NB.on("edit", function () { if (find && document.activeElement && !find.q.parentNode.parentNode.contains(document.activeElement)) find.run(true); });
  NB.on("load", function () { if (find) find.run(); });
  ui.tool("review", "find", { id: "find", label: "Find", icon: "find", type: "toggle", keys: "Mod+F", prio: 1, run: function () { if (ui.panelOpen("find")) ui.closePanel(true); else findPanel(false); }, pressed: function () { return ui.panelOpen("find"); } });
  ui.tool("review", "find", { id: "replace", label: "Replace", icon: "replace", keys: "Mod+Alt+F", prio: 2, run: function () { findPanel(true); } });
  ui.shortcut("Mod+F", function () { findPanel(false); });

  /* =====================================================================
     Dictionary and thesaurus
     ===================================================================== */
  function wordsPanel(mode) {
    var word = wordAtCaret(), target = NB.savedRange ? NB.savedRange.cloneRange() : null;
    if (target && target.collapsed && word) {
      var n = target.startContainer;
      if (n.nodeType === 3) {
        var i = n.data.lastIndexOf(word, target.startOffset);
        if (i >= 0 && i + word.length >= target.startOffset) { target.setStart(n, i); target.setEnd(n, i + word.length); }
      }
    }
    ui.panel("words", mode === "thesaurus" ? "Thesaurus" : "Dictionary", function (body, st) {
      var input = el("input", { type: "search", value: word, placeholder: "A word", "aria-label": "Word", autocomplete: "off" });
      var tabs = el("div", { class: "nb-seg nb-seg--tabs", role: "tablist" });
      var out = el("div", { class: "nb-words" });
      var current = mode;
      [["dictionary", "Definitions"], ["thesaurus", "Synonyms"]].forEach(function (t) {
        var b = el("button", { type: "button", role: "tab", "aria-selected": String(t[0] === current), text: t[1] });
        b.addEventListener("click", function () { current = t[0]; $$("button", tabs).forEach(function (x) { x.setAttribute("aria-selected", String(x === b)); }); st.setTitle(t[0] === "thesaurus" ? "Thesaurus" : "Dictionary"); look(); });
        tabs.appendChild(b);
      });
      body.appendChild(el("div", { class: "nb-side__row" }, [input, ui.button("Look up", look, "btn--primary")]));
      body.appendChild(tabs);
      body.appendChild(out);
      body.appendChild(source("Looks words up at dictionaryapi.dev (English definitions) and Datamuse (synonyms)."));
      input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); look(); } });
      function look() {
        var w = input.value.trim();
        out.textContent = "";
        if (!w) { out.appendChild(status("Select a word in the note, or type one.")); return; }
        out.appendChild(status("Looking up “" + w + "”…"));
        if (current === "dictionary") {
          fetch("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(w)).then(function (r) {
            if (r.status === 404) return [];
            if (!r.ok) throw new Error();
            return r.json();
          }).then(function (entries) {
            out.textContent = "";
            if (!entries.length) { out.appendChild(status("No definition found for “" + w + "”.")); return; }
            var e0 = entries[0];
            out.appendChild(el("h3", { class: "nb-words__word" }, [e0.word, e0.phonetic ? el("span", { class: "nb-words__ph", text: " " + e0.phonetic }) : null]));
            entries.forEach(function (en) {
              (en.meanings || []).forEach(function (m) {
                out.appendChild(el("p", { class: "nb-words__pos", text: m.partOfSpeech }));
                var ol = el("ol");
                m.definitions.slice(0, 3).forEach(function (d) { ol.appendChild(el("li", null, [d.definition, d.example ? el("span", { class: "nb-words__ex", text: " “" + d.example + "”" }) : null])); });
                out.appendChild(ol);
              });
            });
          }).catch(function () { out.textContent = ""; out.appendChild(status("Couldn't reach the dictionary. Check your connection.", "is-error")); });
        } else {
          Promise.all([
            fetch("https://api.datamuse.com/words?rel_syn=" + encodeURIComponent(w) + "&max=24").then(function (r) { return r.json(); }),
            fetch("https://api.datamuse.com/words?ml=" + encodeURIComponent(w) + "&max=16").then(function (r) { return r.json(); })
          ]).then(function (res) {
            out.textContent = "";
            var seen = {}, syn = [], near = [];
            res[0].forEach(function (x) { if (!seen[x.word]) { seen[x.word] = 1; syn.push(x.word); } });
            res[1].forEach(function (x) { if (!seen[x.word] && x.word !== w) { seen[x.word] = 1; near.push(x.word); } });
            if (!syn.length && !near.length) { out.appendChild(status("No synonyms found for “" + w + "”.")); return; }
            var canReplace = target && !target.collapsed && NB.inDoc(target.commonAncestorContainer) && target.toString().trim().toLowerCase() === w.toLowerCase();
            out.appendChild(status(canReplace ? "Click a word to put it in place of “" + w + "”." : "Select the word in the note to replace it from here."));
            [["Synonyms", syn], ["Related", near]].forEach(function (grp) {
              if (!grp[1].length) return;
              out.appendChild(el("p", { class: "nb-words__pos", text: grp[0] }));
              var chips = el("div", { class: "nb-chips" });
              grp[1].forEach(function (s) {
                var b = el("button", { type: "button", class: "nb-chip", text: s, disabled: canReplace ? null : true });
                b.addEventListener("click", function () {
                  if (!target || target.toString().trim().toLowerCase() !== w.toLowerCase()) { NB.toast("That word has changed. Select it again."); return; }
                  NB.savedRange = target;
                  NB.exec("insertText", s);
                  target = null;
                  look();
                });
                chips.appendChild(b);
              });
              out.appendChild(chips);
            });
          }).catch(function () { out.textContent = ""; out.appendChild(status("Couldn't reach Datamuse. Check your connection.", "is-error")); });
        }
      }
      look();
    }, { toggle: false });
  }
  ui.tool("review", "words", { id: "dictionary", label: "Dictionary", icon: "book", prio: 2, run: function () { wordsPanel("dictionary"); } });
  ui.tool("review", "words", { id: "thesaurus", label: "Thesaurus", icon: "thesaurus", keys: "Shift+F7", prio: 2, run: function () { wordsPanel("thesaurus"); } });
  ui.shortcut("Shift+F7", function () { wordsPanel("thesaurus"); });

  /* =====================================================================
     Translate
     ===================================================================== */
  var LANGS = [["en", "English"], ["ja", "Japanese"], ["zh-CN", "Chinese (Simplified)"], ["zh-TW", "Chinese (Traditional)"], ["ko", "Korean"], ["fr", "French"], ["de", "German"],
    ["es", "Spanish"], ["it", "Italian"], ["pt", "Portuguese"], ["nl", "Dutch"], ["ru", "Russian"], ["ar", "Arabic"], ["hi", "Hindi"], ["id", "Indonesian"], ["vi", "Vietnamese"], ["th", "Thai"], ["ms", "Malay"]];
  function chunks(text) {
    var out = [], cur = "";
    text.split(/(?<=[.!?。！？\n])\s*/).forEach(function (s) {
      while (s.length > 480) { out.push(s.slice(0, 480)); s = s.slice(480); }
      if ((cur + " " + s).length > 480) { if (cur) out.push(cur); cur = s; } else cur = cur ? cur + " " + s : s;
    });
    if (cur) out.push(cur);
    return out;
  }
  function translatePanel() {
    var sel = ui.selectedText(), target = NB.savedRange && !NB.savedRange.collapsed ? NB.savedRange.cloneRange() : null;
    ui.panel("translate", "Translate", function (body) {
      function langSelect(val, label) {
        var s = el("select", { "aria-label": label });
        LANGS.forEach(function (l) { s.appendChild(el("option", { value: l[0], text: l[1], selected: l[0] === val })); });
        return s;
      }
      var from = langSelect(NB.prefs.trFrom || "en", "From"), to = langSelect(NB.prefs.trTo || "ja", "To");
      var swap = el("button", { type: "button", class: "nb-rb", "aria-label": "Swap languages", "data-tip": "Swap languages" }, [ui.icon("replace")]);
      swap.addEventListener("click", function () { var a = from.value; from.value = to.value; to.value = a; });
      var input = el("textarea", { rows: "5", "aria-label": "Text to translate", placeholder: "Select text in the note, or type here." });
      input.value = sel;
      var out = el("div", { class: "nb-translate__out", "aria-live": "polite" });
      var actions = el("div", { class: "nb-side__row" });
      body.appendChild(el("div", { class: "nb-side__row nb-translate__langs" }, [from, swap, to]));
      body.appendChild(input);
      body.appendChild(el("div", { class: "nb-side__row" }, [
        ui.button("Translate", go, "btn--primary"),
        ui.button("Use the whole page", function () { input.value = textMap({ prose: true }).text; target = null; })
      ]));
      body.appendChild(out);
      body.appendChild(actions);
      body.appendChild(source("Sends the text to MyMemory (mymemory.translated.net) when you press Translate. Machine translation can be wrong; check it before you rely on it."));
      function go() {
        var text = input.value.trim();
        NB.prefs.trFrom = from.value;
        NB.prefs.trTo = to.value;
        NB.savePrefs();
        out.textContent = "";
        actions.textContent = "";
        if (!text) { out.appendChild(status("There's nothing to translate.")); return; }
        if (from.value === to.value) { out.appendChild(status("Choose two different languages.")); return; }
        if (text.length > 5000) { out.appendChild(status("That's more than 5,000 characters. Translate a smaller part.")); return; }
        out.appendChild(status("Translating…"));
        var parts = chunks(text), pair = from.value + "|" + to.value;
        Promise.all(parts.map(function (p) {
          return fetch("https://api.mymemory.translated.net/get?q=" + encodeURIComponent(p) + "&langpair=" + encodeURIComponent(pair)).then(function (r) { return r.json(); }).then(function (j) {
            if (j.responseStatus && +j.responseStatus !== 200) throw new Error(j.responseDetails || "The translation service refused the request.");
            var t = document.createElement("textarea");
            t.innerHTML = j.responseData.translatedText;
            return t.value;
          });
        })).then(function (res) {
          var result = res.join(" ");
          out.textContent = "";
          out.appendChild(el("p", { class: "nb-translate__text", text: result }));
          actions.appendChild(ui.button("Insert below", function () {
            if (target) NB.savedRange = target;
            var r = NB.restore();
            r.collapse(false);
            NB.savedRange = r;
            NB.insertBlock(el("p", { text: result }));
          }));
          if (target && target.toString().trim() === text) actions.appendChild(ui.button("Replace selection", function () { NB.savedRange = target; NB.exec("insertText", result); target = null; }));
          actions.appendChild(ui.button("Copy", function () { navigator.clipboard.writeText(result).then(function () { NB.toast("Copied."); }, function () { NB.toast("Couldn't copy."); }); }));
        }).catch(function (e) {
          out.textContent = "";
          out.appendChild(status(e.message && !/fetch/i.test(e.message) ? e.message : "Couldn't reach the translation service. Check your connection.", "is-error"));
        });
      }
      if (sel) go();
    }, { toggle: false });
  }
  ui.tool("review", "language", { id: "translate", label: "Translate", icon: "translate", prio: 2, run: translatePanel });

  /* =====================================================================
     Read aloud
     ===================================================================== */
  var speech = window.speechSynthesis;
  var reading = null;   // { map, chunks, i, paused }
  function stopReading() {
    if (speech) speech.cancel();
    reading = null;
    setHighlight("nb-speak", null);
    ui.refresh();
  }
  function readPanel() {
    if (!speech) { NB.toast("This browser can't read text aloud."); return; }
    ui.panel("read", "Read aloud", function (body, st) {
      var voice = el("select", { "aria-label": "Voice" });
      function fillVoices() {
        var vs = speech.getVoices();
        voice.textContent = "";
        vs.forEach(function (v, i) { voice.appendChild(el("option", { value: String(i), text: v.name + " (" + v.lang + ")", selected: v.name === NB.prefs.voice || (!NB.prefs.voice && v.default) })); });
      }
      fillVoices();
      speech.onvoiceschanged = fillVoices;
      var rate = el("input", { type: "range", min: "0.5", max: "2", step: "0.1", value: String(NB.prefs.rate || 1), "aria-label": "Speed" });
      var rateVal = el("span", { class: "nb-penpick__val", text: (NB.prefs.rate || 1) + "×" });
      rate.addEventListener("input", function () { rateVal.textContent = rate.value + "×"; NB.prefs.rate = +rate.value; NB.savePrefs(); });
      var play = ui.button("Play", toggle, "btn--primary"), stop = ui.button("Stop", function () { stopReading(); sync(); });
      var note = status("");
      body.appendChild(el("p", { class: "nb-side__intro", text: "Reads the selected text, or the whole page if nothing is selected, using your device's voices." }));
      body.appendChild(ui.field("Voice", voice));
      body.appendChild(el("label", { class: "nb-penpick__range" }, ["Speed ", rate, rateVal]));
      body.appendChild(el("div", { class: "nb-side__row" }, [play, stop]));
      body.appendChild(note);
      function sync() {
        play.textContent = !reading ? "Play" : reading.paused ? "Resume" : "Pause";
        stop.disabled = !reading;
        note.textContent = reading ? "Reading part " + (reading.i + 1) + " of " + reading.chunks.length + "." : "";
      }
      function speakNext() {
        if (!reading) return;
        if (reading.i >= reading.chunks.length) { stopReading(); sync(); return; }
        var c = reading.chunks[reading.i], u = new SpeechSynthesisUtterance(c.text);
        var vs = speech.getVoices(), v = vs[+voice.value];
        if (v) { u.voice = v; u.lang = v.lang; NB.prefs.voice = v.name; NB.savePrefs(); }
        u.rate = +rate.value;
        u.onboundary = function (e) {
          if (!reading || e.name !== "word") return;
          var len = e.charLength || (c.text.slice(e.charIndex).match(/^\S+/) || [""])[0].length;
          var r = rangeOf(reading.map, c.at + e.charIndex, c.at + e.charIndex + len);
          setHighlight("nb-speak", r ? [r] : null);
        };
        u.onend = function () { if (!reading) return; reading.i++; sync(); speakNext(); };
        u.onerror = function (e) { if (e.error !== "interrupted" && e.error !== "canceled") { NB.toast("Reading aloud stopped: " + e.error); stopReading(); sync(); } };
        speech.speak(u);
        sync();
      }
      function toggle() {
        if (reading && !reading.paused) { speech.pause(); reading.paused = true; sync(); return; }
        if (reading && reading.paused) { speech.resume(); reading.paused = false; sync(); return; }
        var map = textMap({ prose: true }), a = 0, b = map.text.length;
        var r = NB.savedRange;
        if (r && !r.collapsed && NB.inDoc(r.commonAncestorContainer)) {
          var pre = document.createRange();
          pre.setStart(doc, 0);
          pre.setEnd(r.startContainer, r.startOffset);
          var seg = map.segs.filter(function (s) { return s.node === r.startContainer; })[0];
          var segEnd = map.segs.filter(function (s) { return s.node === r.endContainer; })[0];
          if (seg) a = seg.start + r.startOffset;
          if (segEnd) b = segEnd.start + r.endOffset;
        }
        if (!map.text.slice(a, b).trim()) { note.textContent = "There's no text to read."; return; }
        var parts = [], pos = a;
        map.text.slice(a, b).split(/(?<=[.!?。！？\n])/).forEach(function (s) {
          var last = parts[parts.length - 1];
          if (last && (last.text + s).length < 900) last.text += s;
          else parts.push({ at: pos, text: s });
          pos += s.length;
        });
        speech.cancel();
        reading = { map: map, chunks: parts, i: 0, paused: false };
        speakNext();
      }
      st.onclose = function () { stopReading(); speech.onvoiceschanged = null; };
      sync();
    });
  }
  NB.on("load", function () { if (reading) stopReading(); });
  ui.tool("review", "speech", { id: "readAloud", label: "Read aloud", icon: "speaker", type: "toggle", prio: 2, run: readPanel, pressed: function () { return ui.panelOpen("read"); } });

  /* =====================================================================
     Comments: on a stretch of text; the words live in the page's meta
     ===================================================================== */
  function comments() { return NB.getMeta("comments") || {}; }
  function setComments(c) { NB.setMeta("comments", Object.keys(c).length ? c : null); }
  function markResolved() {
    var c = comments();
    $$(".note-comment[data-comment]", doc).forEach(function (s) {
      var k = c[s.getAttribute("data-comment")];
      s.classList.toggle("is-resolved", !!(k && k.done));
    });
  }
  NB.hooks.capture.push(function (clone) { $$(".note-comment.is-resolved", clone).forEach(function (s) { s.classList.remove("is-resolved"); }); });
  NB.on("load", function () { markResolved(); if (ui.panelOpen("comments")) commentsPanel(); });
  NB.on("meta", function () { markResolved(); if (ui.panelOpen("comments")) drawComments(); });
  function newComment() {
    var r = NB.restore();
    if (r.collapsed) {
      var s = window.getSelection();
      if (s.modify) { s.modify("move", "backward", "word"); s.modify("extend", "forward", "word"); r = s.getRangeAt(0); }
    }
    if (r.collapsed || !r.toString().trim()) { NB.toast("Select the text you want to comment on."); return; }
    var a = NB.topBlock(r.startContainer), b = NB.topBlock(r.endContainer);
    if (!a || a !== b || NB.closestIn(r.commonAncestorContainer, ".note-comment")) { NB.toast("Select text within one paragraph that has no comment yet."); return; }
    NB.checkpoint();
    var id = "c-" + NB.uid();
    var span = el("span", { class: "note-comment", "data-comment": id });
    span.appendChild(r.extractContents());
    r.insertNode(span);
    var c = comments();
    c[id] = { text: "", at: Date.now(), done: false };
    setComments(c);
    NB.caretAt(span.nextSibling || span.parentNode, span.nextSibling ? 0 : span.parentNode.childNodes.length);
    commentsPanel(id);
  }
  var drawComments = function () {};
  function commentsPanel(focusId) {
    ui.panel("comments", "Comments", function (body, st) {
      var list = el("div", { class: "nb-comments" });
      var showDone = el("input", { type: "checkbox", checked: !!NB.prefs.showResolved });
      showDone.addEventListener("change", function () { NB.prefs.showResolved = showDone.checked; NB.savePrefs(); draw(); });
      body.appendChild(el("div", { class: "nb-side__row" }, [ui.button("New comment", newComment, "btn--primary"), el("label", { class: "nb-check" }, [showDone, " Show resolved"])]));
      body.appendChild(list);
      function draw(focus) {
        list.textContent = "";
        var c = comments(), spans = $$(".note-comment[data-comment]", doc), seen = {};
        var rows = spans.map(function (s) { var id = s.getAttribute("data-comment"); seen[id] = 1; return { id: id, span: s, c: c[id] || { text: "", at: 0 } }; });
        Object.keys(c).forEach(function (id) { if (!seen[id]) rows.push({ id: id, span: null, c: c[id] }); });
        var shown = rows.filter(function (r) { return showDone.checked || !r.c.done; });
        if (!shown.length) list.appendChild(status(rows.length ? "All comments are resolved." : "No comments on this page. Select some text, then choose New comment."));
        shown.forEach(function (row) {
          var ta = el("textarea", { rows: "2", placeholder: "Write a comment", "aria-label": "Comment" });
          ta.value = row.c.text || "";
          var editing = false;
          ta.addEventListener("focus", function () { if (!editing) { NB.checkpoint(); editing = true; } });
          ta.addEventListener("input", function () { var cc = comments(); cc[row.id] = cc[row.id] || { at: Date.now() }; cc[row.id].text = ta.value; setComments(cc); });
          ta.addEventListener("blur", function () { editing = false; });
          var quote = el("button", { type: "button", class: "nb-comment__quote", text: row.span ? "“" + row.span.textContent.slice(0, 120) + "”" : "The commented text was removed" });
          if (row.span) quote.addEventListener("click", function () { var r = document.createRange(); r.selectNodeContents(row.span); selectRange(r); });
          else quote.disabled = true;
          var resolve = el("button", { type: "button", class: "nb-link-btn", text: row.c.done ? "Reopen" : "Resolve" });
          resolve.addEventListener("click", function () { NB.checkpoint(); var cc = comments(); if (cc[row.id]) cc[row.id].done = !cc[row.id].done; setComments(cc); markResolved(); draw(); });
          var del = el("button", { type: "button", class: "nb-link-btn nb-link-btn--quiet", text: "Delete" });
          del.addEventListener("click", function () {
            NB.checkpoint();
            if (row.span) { var s = row.span; while (s.firstChild) s.parentNode.insertBefore(s.firstChild, s); s.remove(); }
            var cc = comments();
            delete cc[row.id];
            setComments(cc);
            draw();
          });
          var when = row.c.at ? new Date(row.c.at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
          var card = el("div", { class: "nb-comment" + (row.c.done ? " is-done" : ""), "data-id": row.id }, [quote, ta, el("div", { class: "nb-comment__foot" }, [el("span", { class: "nb-comment__when", text: when }), resolve, del])]);
          list.appendChild(card);
          if (focus === row.id) setTimeout(function () { ta.focus(); }, 0);
        });
      }
      drawComments = function () { if (!list.contains(document.activeElement)) draw(); };
      st.onclose = function () { drawComments = function () {}; };
      draw(focusId);
    }, { toggle: false });
  }
  doc.addEventListener("click", function (e) {
    var s = e.target.closest && e.target.closest(".note-comment[data-comment]");
    if (!s || !NB.inDoc(s) || !window.getSelection().isCollapsed) return;
    if (!ui.panelOpen("comments")) commentsPanel();
    var card = $('.nb-comment[data-id="' + s.getAttribute("data-comment") + '"]');
    if (card) { card.scrollIntoView({ block: "nearest" }); card.classList.add("is-flash"); setTimeout(function () { card.classList.remove("is-flash"); }, 900); }
  });
  ui.tool("review", "comments", { id: "newComment", label: "New comment", icon: "comment", keys: "Mod+Alt+M", prio: 1, run: newComment });
  ui.tool("review", "comments", {
    id: "commentsPane", label: "Show comments", icon: "comments", type: "toggle", prio: 2,
    run: function () { if (ui.panelOpen("comments")) ui.closePanel(true); else commentsPanel(); }, pressed: function () { return ui.panelOpen("comments"); }
  });

  /* =====================================================================
     Version history
     ===================================================================== */
  function versionsPanel() {
    ui.panel("versions", "Version history", function (body) {
      var list = el("div", { class: "nb-versions" }), preview = el("div", { class: "nb-version-preview" });
      preview.hidden = true;
      body.appendChild(el("p", { class: "nb-side__intro", text: "A copy of this page is kept when you start changing it and then every ten minutes while you work (the last 40 are kept)." }));
      body.appendChild(el("div", { class: "nb-side__row" }, [ui.button("Save a version now", function () { NB.flushNow(); NB.saveVersionNow().then(load); })]));
      body.appendChild(list);
      body.appendChild(preview);
      function load() {
        if (!NB.loaded) return;
        list.textContent = "";
        list.appendChild(status("Loading…"));
        NB.readVersions(NB.loaded.id).then(function (vs) {
          list.textContent = "";
          if (!vs.length) { list.appendChild(status("No earlier versions yet. They appear once you change the page.")); return; }
          vs.forEach(function (v) {
            var words = (v.text || "").split(/\s+/).filter(Boolean).length;
            var b = el("button", { type: "button", class: "nb-version" }, [
              el("span", { class: "nb-version__when", text: new Date(v.at).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) }),
              el("span", { class: "nb-version__meta", text: (v.title || "Untitled page") + " · " + words + (words === 1 ? " word" : " words") })
            ]);
            b.addEventListener("click", function () { $$(".nb-version", list).forEach(function (x) { x.classList.toggle("is-on", x === b); }); show(v); });
            list.appendChild(b);
          });
        }, function (e) { list.textContent = ""; list.appendChild(status("Couldn't read earlier versions: " + NB.errText(e), "is-error")); });
      }
      function show(v) {
        preview.hidden = false;
        preview.textContent = "";
        var sheet = el("div", { class: "nb-version-preview__doc nb-doc" });
        sheet.innerHTML = NB.sanitize(v.html || "", true);
        $$("[contenteditable]", sheet).forEach(function (n) { n.setAttribute("contenteditable", "false"); });
        NB.hydrate(sheet);
        preview.appendChild(el("h3", { class: "nb-version-preview__title", text: v.title || "Untitled page" }));
        preview.appendChild(sheet);
        preview.appendChild(el("div", { class: "nb-side__row" }, [ui.button("Restore this version", function () {
          NB.restoreVersion(v);
          NB.toast("Restored. The page as it was is kept as a version, and Undo goes back too.");
          load();
          preview.hidden = true;
        }, "btn--primary")]));
        preview.scrollIntoView({ block: "nearest" });
      }
      load();
    });
  }
  ui.tool("review", "history", { id: "versions", label: "Version history", icon: "versions", type: "toggle", prio: 2, run: versionsPanel, pressed: function () { return ui.panelOpen("versions"); } });
  NB.on("load", function () { if (ui.panelOpen("versions")) { ui.closePanel(); versionsPanel(); } });

  NB.review = { textMap: textMap, rangeOf: rangeOf, setHighlight: setHighlight, wordAtCaret: wordAtCaret, status: status, source: source };
})();
