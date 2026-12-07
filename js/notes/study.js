/* =====================================================================
   Komorebi — Study Notes · Study Tools tab
   Summaries, flashcards, questions, revision notes, comparison tables,
   mind maps, definitions, learning objectives and active recall.
   These work in the browser from the text of your notes: they find
   sentences, definitions ("X is …", "Term: …", bold terms, Definition
   tags, two-column tables) and headings. No AI service is connected, so
   results are drafts to edit; each panel says so. Explain also looks the
   term up on Wikipedia when you ask it to.
   ===================================================================== */
(function () {
  "use strict";

  var NB = window.NB;
  if (!NB || !NB.ui) return;
  var ui = NB.ui, el = NB.el, $$ = NB.$$, doc = NB.doc;
  var R = function () { return NB.review || {}; };
  var NOTE = "Made in your browser from this page's text, without AI. Treat it as a draft and edit what you keep.";

  var STOP = ("a an and are as at be been being but by can could did do does for from had has have how i if in into is it its itself just may might more most " +
    "much must no not of on once only or other our out over own same she should so some such than that the their them then there these they this those " +
    "through to too under until up very was we were what when where which while who whom why will with would you your also each both few any all one two " +
    "use used using we're it's let's e.g i.e etc").split(" ");
  var stop = {};
  STOP.forEach(function (w) { stop[w] = 1; });

  /* ---------- reading the page ---------- */
  function clean(t) { return (t || "").replace(/​/g, "").replace(/\s+/g, " ").trim(); }
  function blocks(root) {
    root = root || doc;
    return $$("p, li, h2, h3, h4, blockquote, td, th, figcaption", root).filter(function (n) {
      return !n.closest("[data-live], pre, figure.note-drawing") && !(n.nodeName !== "LI" && n.closest("li")) && !(/^(P)$/.test(n.nodeName) && n.closest("td, th"));
    }).map(function (n) { return { el: n, tag: n.nodeName.toLowerCase(), text: clean(textOf(n)) }; }).filter(function (b) { return b.text; });
  }
  function textOf(n) {
    var c = n.cloneNode(true);
    $$("ul, ol, .note-tag, [data-live]", c).forEach(function (x) { x.remove(); });
    $$(".note-eq", c).forEach(function (x) { x.textContent = x.getAttribute("data-tex") || ""; });
    return c.textContent;
  }
  function sentences(text) {
    return clean(text).split(/(?<=[.!?。！？])\s+(?=[\p{Lu}\p{N}"“'(（\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/u).map(clean).filter(function (s) { return s.length > 2; });
  }
  function words(text) { return (text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).filter(function (w) { return !stop[w] && w.length > 2; }); }
  function source() {
    var r = NB.savedRange;
    if (r && !r.collapsed && NB.inDoc(r.commonAncestorContainer) && clean(r.toString()).length > 20) return { text: clean(r.toString()), scope: "the selected text" };
    return { text: blocks().map(function (b) { return b.text + (/[.!?:]$/.test(b.text) ? "" : "."); }).join(" "), scope: "this page" };
  }
  function trimTo(s, n) { s = clean(s); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s; }

  /* ---------- definitions ---------- */
  var DEF_RE = /^(?:(?:an?|the)\s+)?([\p{L}\p{N}][\p{L}\p{N}\s'’()/&+-]{0,60}?)\s+(?:is|are|refers to|refer to|means|is defined as|are defined as|is called|describes|denotes|represents)\s+(.{6,})$/iu;
  function termOk(t) {
    t = clean(t).replace(/[:\-–—]+$/, "");
    var n = t.split(/\s+/).length;
    return t.length > 1 && t.length < 60 && n <= 6 && !/^(this|that|it|there|which|these|those|he|she|they|we|you|i|here|what|why|how)\b/i.test(t) ? t : null;
  }
  function definitionsIn(root) {
    var out = [], seen = {};
    function add(term, def, el2) {
      term = termOk(term);
      def = clean(def).replace(/^[:\-–—,\s]+/, "");
      if (!term || def.length < 4) return;
      var k = term.toLowerCase();
      if (seen[k]) return;
      seen[k] = 1;
      out.push({ term: term.charAt(0).toUpperCase() + term.slice(1), def: def.charAt(0).toUpperCase() + def.slice(1), el: el2 });
    }
    // two-column tables: term | definition
    $$("table", root || doc).forEach(function (t) {
      $$("tr", t).forEach(function (tr) {
        var cells = $$("td", tr);
        if (cells.length === 2) add(textOf(cells[0]), textOf(cells[1]), tr);
      });
    });
    blocks(root).forEach(function (b) {
      if (/^h\d$/.test(b.tag) || b.tag === "td" || b.tag === "th") return;
      var tagged = b.el.querySelector(':scope > .note-tag[data-tag="definition"]');
      var first = b.el.firstElementChild, lead = null;
      if (first && /^(B|STRONG)$/.test(first.nodeName) && b.text.indexOf(clean(first.textContent)) === 0) lead = clean(first.textContent);
      var m;
      if ((m = /^([^:]{2,60}):\s+(.{4,})$/.exec(b.text)) && (tagged || lead || termOk(m[1]))) { add(m[1], m[2], b.el); return; }
      if ((m = /^([^–—]{2,60})\s+[–—-]\s+(.{4,})$/.exec(b.text)) && (tagged || lead)) { add(m[1], m[2], b.el); return; }
      if (lead && b.text.length > lead.length + 4) { add(lead, b.text.slice(lead.length), b.el); return; }
      sentences(b.text).forEach(function (s, i) {
        if ((m = DEF_RE.exec(s)) && (i === 0 || tagged || /\b(is defined as|refers to|means)\b/i.test(s))) add(m[1], s, b.el);
      });
    });
    return out;
  }
  function definitionsInText(text) {
    var out = [];
    sentences(text).forEach(function (s) {
      var m = DEF_RE.exec(s);
      if (m && termOk(m[1])) out.push({ term: termOk(m[1]), def: s });
    });
    return out;
  }
  // headings with the text under each
  function outline() {
    var out = [], cur = null;
    blocks().forEach(function (b) {
      if (/^h[234]$/.test(b.tag)) { cur = { heading: b.text, level: +b.tag[1], text: [], el: b.el }; out.push(cur); }
      else if (cur) cur.text.push(b.text);
    });
    return out;
  }

  /* ---------- summarising: the sentences that carry the most frequent ideas ---------- */
  function summarise(text, max) {
    var ss = sentences(text);
    if (ss.length <= 2) return ss;
    var freq = {}, top = 0;
    words(text).forEach(function (w) { freq[w] = (freq[w] || 0) + 1; top = Math.max(top, freq[w]); });
    var scored = ss.map(function (s, i) {
      var ws = words(s);
      var score = ws.reduce(function (n, w) { return n + freq[w] / top; }, 0) / Math.pow(Math.max(ws.length, 1), .35);
      if (i === 0) score *= 1.15;
      if (s.length < 25) score *= .5;
      return { s: s, i: i, score: score };
    });
    var n = Math.max(1, Math.min(max || 6, Math.ceil(ss.length * .3)));
    return scored.slice().sort(function (a, b) { return b.score - a.score; }).slice(0, n).sort(function (a, b) { return a.i - b.i; }).map(function (x) { return x.s; });
  }
  function keyTerms(text, n) {
    var freq = {};
    words(text).forEach(function (w) { if (!/^\d+$/.test(w)) freq[w] = (freq[w] || 0) + 1; });
    return Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; }).slice(0, n);
  }

  /* ---------- putting results into the note ---------- */
  function html(nodes) { var d = el("div"); nodes.forEach(function (n) { d.appendChild(n.cloneNode(true)); }); return d.innerHTML; }
  function insertNodes(nodes) {
    if (!nodes.length || !NB.loaded) return;
    NB.insertBlock(nodes[0]);
    var prev = nodes[0];
    nodes.slice(1).forEach(function (n) { prev.after(n); prev = n; });
    NB.hydrate(prev.parentNode || doc);
    NB.markDirty();
    prev.scrollIntoView({ block: "nearest" });
  }
  function actions(make, opts) {
    opts = opts || {};
    var row = el("div", { class: "nb-side__row nb-side__actions" });
    row.appendChild(ui.button(opts.insertLabel || "Insert into page", function () { insertNodes(make()); NB.toast("Added to the page."); }, "btn--primary"));
    if (opts.page) row.appendChild(ui.button("As a new page", function () {
      var title = opts.page(), body = html(make());
      NB.createPage(title, body).then(function () { NB.toast("Made the page “" + title + "”."); }, function (e) { NB.toast(e.message); });
    }));
    row.appendChild(ui.button("Copy", function () {
      var text = make().map(function (n) { return n.innerText || n.textContent; }).join("\n\n");
      navigator.clipboard.writeText(text).then(function () { NB.toast("Copied."); }, function () { NB.toast("Couldn't copy."); });
    }));
    return row;
  }
  function intro(body, text) { body.appendChild(el("p", { class: "nb-side__intro", text: text })); }
  function note(body) { body.appendChild(el("p", { class: "nb-side__source", text: NOTE })); }
  function empty(body, text) { body.appendChild(el("p", { class: "nb-side__status", text: text })); note(body); }
  function pageTitle() { return (NB.titleEl.value || "Untitled page").trim(); }
  function list(items, tag) { var l = el(tag || "ul"); items.forEach(function (t) { l.appendChild(typeof t === "string" ? el("li", { text: t }) : t); }); return l; }
  function defItem(d) { return el("li", null, [el("b", { text: d.term }), ": " + d.def.replace(new RegExp("^" + d.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s+", "i"), "")]); }

  /* =====================================================================
     Summarise and Explain
     ===================================================================== */
  function summarisePanel() {
    ui.panel("study", "Summary", function (body) {
      var src = source(), pts = summarise(src.text, 6);
      intro(body, "The key sentences of " + src.scope + ", in their original order.");
      if (!pts.length) { empty(body, "There isn't enough text to summarise yet."); return; }
      body.appendChild(list(pts));
      body.appendChild(actions(function () {
        return [el("div", { class: "note-callout note-callout--info" }, [el("p", null, [el("b", { text: "Summary" })]), list(pts)])];
      }));
      note(body);
    }, { toggle: false });
  }
  function explainPanel() {
    var term = (NB.review && NB.review.wordAtCaret ? NB.review.wordAtCaret() : ui.selectedText()).trim();
    ui.panel("study", "Explain", function (body) {
      var input = el("input", { type: "search", value: term, placeholder: "A term or concept", "aria-label": "Term", autocomplete: "off" });
      var out = el("div");
      body.appendChild(el("div", { class: "nb-side__row" }, [input, ui.button("Explain", go, "btn--primary")]));
      body.appendChild(out);
      body.appendChild(el("p", { class: "nb-side__source", text: "Looks through all your notes first, then fetches the Wikipedia summary (en.wikipedia.org) when you press Explain. No AI is used." }));
      input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } });
      function go() {
        var t = clean(input.value);
        out.textContent = "";
        if (!t) { out.appendChild(el("p", { class: "nb-side__status", text: "Select a term in the note, or type one." })); return; }
        var re = new RegExp("\\b" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i"), hits = [];
        definitionsIn().forEach(function (d) { if (re.test(d.term)) hits.push({ text: d.def, where: "This page", id: null }); });
        NB.listPages().forEach(function (p) {
          if (NB.loaded && p.id === NB.loaded.id) return;
          var defs = definitionsInText(p.text).filter(function (d) { return re.test(d.term); });
          var ss = defs.length ? defs.map(function (d) { return d.def; }) : sentences(p.text).filter(function (s) { return re.test(s); }).slice(0, 1);
          ss.slice(0, 2).forEach(function (s) { hits.push({ text: s, where: p.unitName + " › " + (p.title || "Untitled page"), id: p.id }); });
        });
        out.appendChild(el("h3", { class: "nb-side__h", text: "In your notes" }));
        if (!hits.length) out.appendChild(el("p", { class: "nb-side__status", text: "“" + t + "” isn't explained anywhere in your notes yet." }));
        hits.slice(0, 6).forEach(function (h) {
          var where = h.id ? el("button", { type: "button", class: "nb-link-btn", text: h.where }) : el("span", { class: "nb-side__where", text: h.where });
          if (h.id) where.addEventListener("click", function () { NB.goToPage(h.id); });
          out.appendChild(el("div", { class: "nb-explain" }, [el("p", { text: h.text }), where]));
        });
        var wiki = el("div", null, [el("h3", { class: "nb-side__h", text: "Wikipedia" }), el("p", { class: "nb-side__status", text: "Looking it up…" })]);
        out.appendChild(wiki);
        fetch("https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(t.replace(/\s+/g, "_"))).then(function (r) {
          if (r.status === 404) return null;
          if (!r.ok) throw new Error();
          return r.json();
        }).then(function (j) {
          wiki.lastChild.remove();
          if (!j || !j.extract || j.type === "disambiguation") { wiki.appendChild(el("p", { class: "nb-side__status", text: j && j.type === "disambiguation" ? "“" + t + "” has several meanings on Wikipedia. Try a more specific term." : "Wikipedia has no article called “" + t + "”." })); return; }
          var link = el("a", { href: j.content_urls && j.content_urls.desktop ? j.content_urls.desktop.page : "https://en.wikipedia.org/wiki/" + encodeURIComponent(t), target: "_blank", rel: "noopener", text: "Read on Wikipedia" });
          wiki.appendChild(el("p", { text: j.extract }));
          wiki.appendChild(link);
          wiki.appendChild(actions(function () {
            return [el("div", { class: "note-callout note-callout--tip" }, [el("p", null, [el("b", { text: j.title + ": " }), j.extract]), el("p", null, [el("a", { href: link.href, text: "Source: Wikipedia" })])])];
          }, { insertLabel: "Insert as a callout" }));
        }).catch(function () { wiki.lastChild.textContent = "Couldn't reach Wikipedia. Check your connection."; });
      }
      if (term) go();
    }, { toggle: false });
  }
  ui.tool("study", "understand", { id: "summarise", label: "Summarise (selection or page)", icon: "summary", prio: 1, run: summarisePanel });
  ui.tool("study", "understand", { id: "explain", label: "Explain the selected term", icon: "explain", prio: 1, run: explainPanel });

  /* =====================================================================
     Flashcards, multiple choice, short answer
     ===================================================================== */
  function cardsFrom() {
    var cards = definitionsIn().map(function (d) { return { q: d.term, a: d.def }; });
    var seen = {};
    cards.forEach(function (c) { seen[c.q.toLowerCase()] = 1; });
    outline().forEach(function (s) {
      if (seen[s.heading.toLowerCase()] || !s.text.length) return;
      var gist = summarise(s.text.join(" "), 2).join(" ");
      if (gist) cards.push({ q: s.heading, a: gist });
    });
    // "Q: … A: …" lines
    blocks().forEach(function (b) {
      var m = /^(?:q(?:uestion)?)[:.]\s*(.+?)\s+(?:a(?:nswer)?)[:.]\s*(.+)$/i.exec(b.text);
      if (m) cards.push({ q: m[1], a: m[2] });
    });
    return cards;
  }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function flashcardsPanel() {
    ui.panel("study", "Flashcards", function (body) {
      var all = cardsFrom();
      intro(body, "Cards from the definitions and headings on this page. Click the card (or press Space) to turn it over.");
      if (!all.length) { empty(body, "No cards yet. Write definitions such as “Term: meaning” or “X is …”, or add headings with notes under them."); return; }
      var deck = all.slice(), i = 0, flipped = false, known = 0;
      var card = el("button", { type: "button", class: "nb-card", "aria-live": "polite" });
      var count = el("p", { class: "nb-side__status" });
      function draw() {
        var c = deck[i];
        card.textContent = "";
        card.classList.toggle("is-back", flipped);
        card.appendChild(el("span", { class: "nb-card__side", text: flipped ? "Answer" : "Prompt" }));
        card.appendChild(el("span", { class: "nb-card__text", text: flipped ? c.a : c.q }));
        count.textContent = "Card " + (i + 1) + " of " + deck.length + (known ? " · " + known + " known" : "");
      }
      function next(knew) {
        if (knew) { known++; deck.splice(i, 1); if (!deck.length) { card.textContent = ""; card.appendChild(el("span", { class: "nb-card__text", text: "All " + all.length + " cards done." })); count.textContent = ""; return; } }
        else i++;
        if (i >= deck.length) i = 0;
        flipped = false;
        draw();
      }
      card.addEventListener("click", function () { if (!deck.length) return; flipped = !flipped; draw(); });
      card.addEventListener("keydown", function (e) { if (e.key === " ") { e.preventDefault(); card.click(); } });
      body.appendChild(card);
      body.appendChild(count);
      body.appendChild(el("div", { class: "nb-side__row" }, [
        ui.button("Again", function () { next(false); }), ui.button("Got it", function () { next(true); }, "btn--primary"),
        ui.button("Shuffle", function () { deck = shuffle(deck); i = 0; flipped = false; draw(); })
      ]));
      body.appendChild(el("h3", { class: "nb-side__h", text: "All cards (" + all.length + ")" }));
      body.appendChild(list(all.map(function (c) { return el("li", null, [el("b", { text: c.q }), " — " + trimTo(c.a, 140)]); })));
      body.appendChild(actions(function () {
        var t = NB.insert.makeTable(all.length + 1, 2, true);
        var rows = $$("tr", t);
        rows[0].children[0].textContent = "Prompt";
        rows[0].children[1].textContent = "Answer";
        all.forEach(function (c, k) { rows[k + 1].children[0].textContent = c.q; rows[k + 1].children[1].textContent = c.a; });
        return [t];
      }, { insertLabel: "Insert as a table", page: function () { return "Flashcards – " + pageTitle(); } }));
      note(body);
      draw();
    }, { toggle: false });
  }
  function mcqsFrom() {
    var defs = definitionsIn();
    // other terms from this unit make better wrong answers
    var pool = defs.map(function (d) { return d.term; });
    NB.listPages().forEach(function (p) {
      if (NB.loaded && (p.id === NB.loaded.id || p.unit !== NB.loaded.unit)) return;
      definitionsInText(p.text).forEach(function (d) { if (pool.indexOf(d.term) < 0) pool.push(d.term); });
    });
    pool = pool.concat(outline().map(function (s) { return s.heading; }).filter(function (h) { return pool.indexOf(h) < 0 && termOk(h); }));
    return defs.filter(function () { return pool.length >= 2; }).map(function (d) {
      var masked = d.def.replace(new RegExp(d.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), "_____");
      var wrong = shuffle(pool.filter(function (t) { return t.toLowerCase() !== d.term.toLowerCase(); })).slice(0, 3);
      return { q: masked, answer: d.term, options: shuffle([d.term].concat(wrong)) };
    });
  }
  function mcqPanel() {
    ui.panel("study", "Multiple choice", function (body) {
      var qs = mcqsFrom();
      intro(body, "Which term matches each description? Wrong answers come from other terms in this page and unit.");
      if (!qs.length) { empty(body, "Multiple-choice questions need at least two definitions on this page (for example “Term: meaning” or “X is …”)."); return; }
      var score = el("p", { class: "nb-side__status", "aria-live": "polite" }), right = 0, done = 0;
      qs.forEach(function (q, n) {
        var box = el("fieldset", { class: "nb-mcq" }, [el("legend", { text: (n + 1) + ". " + q.q })]);
        q.options.forEach(function (o) {
          var b = el("button", { type: "button", class: "nb-mcq__opt", text: o });
          b.addEventListener("click", function () {
            if (box.classList.contains("is-done")) return;
            box.classList.add("is-done");
            done++;
            if (o === q.answer) right++;
            $$("button", box).forEach(function (x) { x.classList.toggle("is-right", x.textContent === q.answer); x.classList.toggle("is-wrong", x === b && o !== q.answer); x.disabled = true; });
            score.textContent = right + " of " + done + " correct" + (done === qs.length ? " · finished" : "");
          });
          box.appendChild(b);
        });
        body.appendChild(box);
      });
      body.appendChild(score);
      body.appendChild(actions(function () {
        var ol = el("ol");
        qs.forEach(function (q) {
          var li = el("li", null, [q.q]);
          li.appendChild(list(q.options.map(function (o, k) { return String.fromCharCode(97 + k) + ") " + o; })));
          ol.appendChild(li);
        });
        var key = qs.map(function (q, k) { return (k + 1) + " " + String.fromCharCode(97 + q.options.indexOf(q.answer)); }).join(" · ");
        return [el("h3", { text: "Multiple choice" }), ol, el("div", { class: "note-callout note-callout--tip" }, [el("p", { text: "Answers: " + key })])];
      }, { page: function () { return "Quiz – " + pageTitle(); } }));
      note(body);
    }, { toggle: false });
  }
  function shortQs() {
    var out = [];
    definitionsIn().forEach(function (d) { out.push({ q: "What is " + d.term.replace(/^./, function (c) { return /^[A-Z]{2}/.test(d.term) ? c : c.toLowerCase(); }) + "?", a: d.def }); });
    outline().forEach(function (s) { if (s.text.length) out.push({ q: "Explain " + s.heading.replace(/[.:]$/, "") + ".", a: summarise(s.text.join(" "), 2).join(" ") }); });
    sentences(source().text).forEach(function (s) {
      var m = /^(.{8,}?)\s+because\s+(.{6,})$/i.exec(s);
      if (m) out.push({ q: "Why " + m[1].replace(/^./, function (c) { return c.toLowerCase(); }).replace(/[.!?]$/, "") + "?", a: "Because " + m[2] });
    });
    return out.slice(0, 25);
  }
  function shortPanel() {
    ui.panel("study", "Short-answer questions", function (body) {
      var qs = shortQs();
      intro(body, "Answer in your own words, then check against your notes.");
      if (!qs.length) { empty(body, "No questions yet. They come from definitions, headings with notes under them, and sentences that say “because”."); return; }
      var ol = el("ol", { class: "nb-shortqs" });
      qs.forEach(function (q) {
        var ans = el("p", { class: "nb-shortqs__a", text: q.a });
        ans.hidden = true;
        var show = el("button", { type: "button", class: "nb-link-btn", text: "Show answer" });
        show.addEventListener("click", function () { ans.hidden = !ans.hidden; show.textContent = ans.hidden ? "Show answer" : "Hide answer"; });
        ol.appendChild(el("li", null, [el("p", { text: q.q }), show, ans]));
      });
      body.appendChild(ol);
      body.appendChild(actions(function () {
        return [el("h3", { text: "Questions" }), list(qs.map(function (q) { return q.q; }), "ol"),
          el("div", { class: "note-callout note-callout--tip" }, [el("p", null, [el("b", { text: "Answers" })]), list(qs.map(function (q) { return q.a; }), "ol")])];
      }, { page: function () { return "Questions – " + pageTitle(); } }));
      note(body);
    }, { toggle: false });
  }
  ui.tool("study", "practise", { id: "flashcards", label: "Flashcards", icon: "cards", prio: 1, run: flashcardsPanel });
  ui.tool("study", "practise", { id: "mcq", label: "Multiple-choice questions", icon: "mcq", prio: 1, run: mcqPanel });
  ui.tool("study", "practise", { id: "shortAnswer", label: "Short-answer questions", icon: "short", prio: 2, run: shortPanel });

  /* =====================================================================
     Revision notes, comparison table, mind map
     ===================================================================== */
  function objectives() {
    var out = [], seen = {};
    sentences(source().text).concat(blocks().filter(function (b) { return b.tag === "li"; }).map(function (b) { return b.text; })).forEach(function (s) {
      if (/\b(be able to|learning (objective|outcome)s?|objectives?|aims? (is|are|to)|you (will|should) (learn|understand|know|be able)|by the end)\b/i.test(s) && !seen[s]) { seen[s] = 1; out.push({ text: s, found: true }); }
    });
    outline().forEach(function (s) {
      var t = (s.level <= 3 ? "Explain " : "Describe ") + s.heading.replace(/[.:]$/, "").replace(/^./, function (c) { return /^[A-Z]{2}/.test(s.heading) ? c : c.toLowerCase(); });
      if (!seen[t]) { seen[t] = 1; out.push({ text: t, found: false }); }
    });
    definitionsIn().slice(0, 8).forEach(function (d) { var t = "Define " + d.term; if (!seen[t]) { seen[t] = 1; out.push({ text: t, found: false }); } });
    return out;
  }
  function checklist(items) {
    var ul = el("ul", { class: "checklist" });
    items.forEach(function (t) { ul.appendChild(el("li", { "data-checked": "false", text: t })); });
    return ul;
  }
  function revisionNotes() {
    if (!NB.loaded) return;
    var title = pageTitle(), src = source(), defs = definitionsIn(), out = outline(), sum = summarise(src.text, 5), obj = objectives();
    var nodes = [];
    nodes.push(el("p", null, ["Revision notes for ", el("a", { href: "#note:" + NB.loaded.id, text: title }), ", made " + new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) + ". Edit freely."]));
    if (sum.length) nodes.push(el("div", { class: "note-callout note-callout--info" }, [el("p", null, [el("b", { text: "In short" })]), list(sum)]));
    if (defs.length) { nodes.push(el("h2", { text: "Key definitions" })); nodes.push(list(defs.map(defItem))); }
    if (out.length) {
      nodes.push(el("h2", { text: "Outline" }));
      out.forEach(function (s) {
        nodes.push(el(s.level <= 3 ? "h3" : "h4", { text: s.heading }));
        var pts = summarise(s.text.join(" "), 3);
        if (pts.length) nodes.push(list(pts));
      });
    }
    var qs = shortQs().slice(0, 8).map(function (q) { return q.q; });
    if (qs.length) { nodes.push(el("h2", { text: "Test yourself" })); nodes.push(checklist(qs)); }
    if (obj.length) { nodes.push(el("h2", { text: "I can…" })); nodes.push(checklist(obj.slice(0, 10).map(function (o) { return o.text; }))); }
    if (nodes.length < 2) { NB.toast("There isn't enough on this page to make revision notes yet."); return; }
    NB.createPage("Revision – " + title, html(nodes)).then(function () { NB.toast("Made revision notes as a new page in this section."); }, function (e) { NB.toast(e.message); });
  }
  function comparePanel() {
    ui.panel("study", "Comparison table", function (body) {
      var sel = ui.selectedText(), defs = definitionsIn(), out = outline();
      var guess = sel && /,|\bvs\.?\b|\band\b/i.test(sel) ? sel.split(/\s*(?:,|\bvs\.?|\band\b)\s*/i).map(clean).filter(Boolean)
        : (out.filter(function (s) { return s.level >= 3; }).map(function (s) { return s.heading; }).slice(0, 4));
      if (guess.length < 2) guess = defs.slice(0, 3).map(function (d) { return d.term; });
      var items = el("input", { type: "text", value: guess.join(", "), "aria-label": "Things to compare" });
      var crit = el("input", { type: "text", value: "Definition, Key features, Example", "aria-label": "Compare by" });
      intro(body, "A table with a column for each thing and a row for each point. Cells are filled from your notes where a match is found; the rest are left for you.");
      body.appendChild(ui.field("Compare (separate with commas)", items));
      body.appendChild(ui.field("By (separate with commas)", crit));
      body.appendChild(actions(function () {
        var things = items.value.split(",").map(clean).filter(Boolean).slice(0, 6), points = crit.value.split(",").map(clean).filter(Boolean).slice(0, 10);
        if (things.length < 2) { NB.toast("Name at least two things to compare."); return []; }
        var t = NB.insert.makeTable(points.length + 1, things.length + 1, true), rows = $$("tr", t);
        rows[0].children[0].textContent = "";
        things.forEach(function (th, k) { rows[0].children[k + 1].textContent = th; });
        points.forEach(function (p, r) {
          rows[r + 1].children[0].textContent = p;
          things.forEach(function (th, k) {
            var cell = rows[r + 1].children[k + 1], low = th.toLowerCase(), v = "";
            if (/defin|what/i.test(p)) { var d = defs.filter(function (x) { return x.term.toLowerCase() === low; })[0]; if (d) v = d.def; }
            else {
              var sec = out.filter(function (s) { return s.heading.toLowerCase().indexOf(low) >= 0; })[0];
              var hay = sec ? sec.text.join(" ") : "";
              var pw = words(p);
              var hit = sentences(hay).filter(function (s) { return pw.some(function (w) { return s.toLowerCase().indexOf(w.replace(/s$/, "")) >= 0; }); })[0];
              if (hit) v = hit;
              else if (/feature|key|main/i.test(p) && sec) v = summarise(hay, 1).join(" ");
            }
            if (v) cell.textContent = v;
          });
        });
        return [t];
      }, { insertLabel: "Insert table" }));
      note(body);
    }, { toggle: false });
  }
  function mindMapData() {
    var title = pageTitle(), out = outline().filter(function (s) { return s.level <= 3; }), defs = definitionsIn();
    var branches;
    if (out.length >= 2) {
      branches = out.slice(0, 8).map(function (s) {
        var text = s.text.join(" ");
        var leaves = definitionsIn(null).filter(function (d) { return text.indexOf(d.def.slice(0, 30)) >= 0; }).map(function (d) { return d.term; });
        if (leaves.length < 2) leaves = leaves.concat(keyTerms(text, 3).filter(function (k) { return leaves.indexOf(k) < 0; }));
        return { label: s.heading, leaves: leaves.slice(0, 3) };
      });
    } else if (defs.length >= 2) {
      branches = defs.slice(0, 8).map(function (d) { return { label: d.term, leaves: keyTerms(d.def, 2) }; });
    } else {
      var text = source().text;
      branches = keyTerms(text, 6).map(function (k) { return { label: k, leaves: [] }; });
    }
    return { title: title, branches: branches };
  }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function mindMapSvg(data) {
    var W = 1000, H = 640, cx = W / 2, cy = H / 2, n = data.branches.length, INK = "#3f3836";
    var COL = ["#f8e2dd", "#e4e9d6", "#e6dcef", "#d8e4ef", "#f9dcc0", "#d6ede4", "#f6d5cf", "#e7e2dc"];
    var lines = "", nodes = "";
    function node(x, y, text, fill, size, bold) {
      var t = trimTo(text, 26), w = Math.max(70, t.length * size * .56 + 28), h = size * 2.1;
      return '<rect x="' + (x - w / 2).toFixed(0) + '" y="' + (y - h / 2).toFixed(0) + '" width="' + w.toFixed(0) + '" height="' + h.toFixed(0) + '" rx="' + (h / 2).toFixed(0) + '" fill="' + fill + '" stroke="' + INK + '" stroke-width="1.5"/>' +
        '<text x="' + x.toFixed(0) + '" y="' + (y + size * .35).toFixed(0) + '" text-anchor="middle" font-size="' + size + '" font-family="Lora, Georgia, serif"' + (bold ? ' font-weight="600"' : "") + ' fill="' + INK + '">' + esc(t) + "</text>";
    }
    data.branches.forEach(function (b, i) {
      var a = -Math.PI / 2 + i * 2 * Math.PI / Math.max(n, 1), bx = cx + Math.cos(a) * 250, by = cy + Math.sin(a) * 175;
      lines += '<path d="M' + cx + " " + cy + "Q" + ((cx + bx) / 2).toFixed(0) + " " + (cy + (by - cy) * .2).toFixed(0) + " " + bx.toFixed(0) + " " + by.toFixed(0) + '" fill="none" stroke="' + INK + '" stroke-width="2" stroke-opacity=".55"/>';
      b.leaves.forEach(function (l, j) {
        var la = a + (j - (b.leaves.length - 1) / 2) * .32, lx = cx + Math.cos(la) * 410, ly = cy + Math.sin(la) * 270;
        lx = Math.max(80, Math.min(W - 80, lx));
        ly = Math.max(24, Math.min(H - 24, ly));
        lines += '<path d="M' + bx.toFixed(0) + " " + by.toFixed(0) + "L" + lx.toFixed(0) + " " + ly.toFixed(0) + '" fill="none" stroke="' + INK + '" stroke-width="1.2" stroke-opacity=".4"/>';
        nodes += node(lx, ly, l, "#fdfbf7", 14);
      });
      nodes += node(bx, by, b.label, COL[i % COL.length], 17, false);
    });
    nodes += node(cx, cy, data.title, "#f2d7d3", 21, true);
    return '<svg class="note-ink" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H + '">' + lines + nodes + "</svg>";
  }
  function mindMapPanel() {
    ui.panel("study", "Mind map", function (body) {
      var data = mindMapData();
      intro(body, "The page title in the middle, its headings (or definitions) around it, and key terms beyond. After inserting, use the Draw tab to move, add or relabel parts.");
      if (!data.branches.length) { empty(body, "There isn't enough on this page to map yet."); return; }
      var prev = el("div", { class: "nb-mindmap" });
      prev.innerHTML = NB.sanitize(mindMapSvg(data), true);
      body.appendChild(prev);
      var row = el("div", { class: "nb-side__row nb-side__actions" });
      row.appendChild(ui.button("Insert into page", function () { NB.insert.insertDrawing(mindMapSvg(data)); NB.toast("Added the mind map to the page."); }, "btn--primary"));
      body.appendChild(row);
      note(body);
    }, { toggle: false });
  }
  ui.tool("study", "make", { id: "revision", label: "Revision notes (new page)", icon: "revision", prio: 2, run: revisionNotes });
  ui.tool("study", "make", { id: "compare", label: "Comparison table", icon: "compare", prio: 2, run: comparePanel });
  ui.tool("study", "make", { id: "mindmap", label: "Mind map", icon: "mindmap", prio: 2, run: mindMapPanel });

  /* =====================================================================
     Definitions and learning objectives
     ===================================================================== */
  function definitionsPanel() {
    ui.panel("study", "Key definitions", function (body) {
      var defs = definitionsIn();
      intro(body, "Definitions found on this page: “Term: meaning”, “X is …”, bold terms, Definition tags and two-column tables.");
      if (!defs.length) { empty(body, "No definitions found. Try writing them as “Term: meaning”, or tag a line with Home › Tags › Definition."); return; }
      var ul = el("ul", { class: "nb-defs" });
      defs.forEach(function (d) {
        var li = defItem(d);
        li.addEventListener("click", function () { if (d.el && d.el.isConnected) { d.el.scrollIntoView({ block: "center" }); d.el.classList.add("is-current"); setTimeout(function () { d.el.classList.remove("is-current"); }, 1200); } });
        ul.appendChild(li);
      });
      body.appendChild(ul);
      body.appendChild(actions(function () { return [el("h3", { text: "Key definitions" }), list(defs.map(defItem))]; }));
      note(body);
    }, { toggle: false });
  }
  function objectivesPanel() {
    ui.panel("study", "Learning objectives", function (body) {
      var obj = objectives();
      intro(body, "Objectives stated in your notes, then suggestions made from the headings and definitions.");
      if (!obj.length) { empty(body, "Nothing to go on yet: add headings, definitions, or a line such as “By the end you should be able to …”."); return; }
      var found = obj.filter(function (o) { return o.found; }), sugg = obj.filter(function (o) { return !o.found; });
      if (found.length) { body.appendChild(el("h3", { class: "nb-side__h", text: "In your notes" })); body.appendChild(list(found.map(function (o) { return o.text; }))); }
      if (sugg.length) { body.appendChild(el("h3", { class: "nb-side__h", text: "Suggested" })); body.appendChild(list(sugg.map(function (o) { return o.text; }))); }
      body.appendChild(actions(function () { return [el("h3", { text: "Learning objectives" }), checklist(obj.map(function (o) { return o.text; }))]; }, { insertLabel: "Insert as a checklist" }));
      note(body);
    }, { toggle: false });
  }
  ui.tool("study", "extract", { id: "definitions", label: "Extract key definitions", icon: "definition", prio: 2, run: definitionsPanel });
  ui.tool("study", "extract", { id: "objectives", label: "Learning objectives", icon: "target", prio: 3, run: objectivesPanel });

  /* =====================================================================
     Active recall: key parts of the page are hidden until you click them
     ===================================================================== */
  var recall = null;   // { mode, items, bar }
  var RECALL_SEL = {
    terms: 'b, strong, [style*="font-weight: bold"], [style*="font-weight: 700"], [style*="font-weight: 600"], [style*="background-color"], mark, .note-eq, td:not(:first-child)',
    lines: "li, h2 ~ p, h3 ~ p, h4 ~ p, td:not(:first-child), .note-eq"
  };
  function recallItems(mode) {
    var items = $$(RECALL_SEL[mode], doc).filter(function (n) {
      return clean(n.textContent) && !n.closest("[data-live], .note-tag, figure.note-drawing") && !n.matches("h2, h3, h4, th");
    });
    return items.filter(function (n) { return !items.some(function (o) { return o !== n && o.contains(n); }); });
  }
  function startRecall(mode) {
    if (recall) stopRecall();
    NB.flushNow();
    var items = recallItems(mode);
    if (!items.length) {
      NB.toast(mode === "terms" ? "Nothing to hide: make key terms bold or highlight them, or put answers in a table, then try again." : "Nothing to hide: this page has no lists or paragraphs under headings.");
      return;
    }
    items.forEach(function (n) { n.classList.add("nb-hidden"); });
    doc.setAttribute("contenteditable", "false");
    doc.classList.add("nb-recall");
    var count = el("span", { class: "nb-recall-bar__count" });
    var bar = el("div", { class: "nb-recall-bar", role: "status" }, [
      el("b", { text: "Active recall" }), count,
      ui.button("Reveal all", function () { items.forEach(function (n) { n.classList.add("is-revealed"); }); upd(); }),
      ui.button("Hide all", function () { items.forEach(function (n) { n.classList.remove("is-revealed"); }); upd(); }),
      ui.button("Done", stopRecall, "btn--primary")
    ]);
    NB.pageWrap.insertBefore(bar, NB.pageWrap.firstChild);
    function upd() { count.textContent = items.filter(function (n) { return n.classList.contains("is-revealed"); }).length + " of " + items.length + " revealed · click a blurred part to check yourself"; }
    recall = { mode: mode, items: items, bar: bar, upd: upd };
    upd();
    ui.refresh();
  }
  function stopRecall() {
    if (!recall) return;
    recall.items.forEach(function (n) { n.classList.remove("nb-hidden", "is-revealed"); if (!n.getAttribute("class")) n.removeAttribute("class"); });
    recall.bar.remove();
    doc.setAttribute("contenteditable", "true");
    doc.classList.remove("nb-recall");
    recall = null;
    ui.refresh();
  }
  doc.addEventListener("click", function (e) {
    if (!recall) return;
    var n = e.target.closest && e.target.closest(".nb-hidden");
    if (n) { n.classList.toggle("is-revealed"); recall.upd(); }
  });
  NB.hooks.capture.push(function (clone) {
    $$(".nb-hidden", clone).forEach(function (n) { n.classList.remove("nb-hidden"); if (!n.getAttribute("class")) n.removeAttribute("class"); });
    clone.classList && clone.classList.remove("nb-recall");
  });
  NB.on("load", stopRecall);
  ui.tool("study", "recall", {
    id: "recall", label: "Active recall", icon: "recall", type: "split", prio: 1, menuLabel: "What to hide",
    hint: "Hides key parts of the page until you click them",
    run: function () { if (recall) stopRecall(); else startRecall("terms"); }, pressed: function () { return !!recall; },
    menu: function () {
      return [
        { label: "Hide key terms (bold, highlights, equations, table answers)", checked: !!recall && recall.mode === "terms", run: function () { startRecall("terms"); } },
        { label: "Hide whole lines (list items, notes under headings)", checked: !!recall && recall.mode === "lines", run: function () { startRecall("lines"); } },
        { sep: true },
        { label: "Stop active recall", disabled: !recall, run: stopRecall }
      ];
    }
  });

  NB.study = { definitionsIn: definitionsIn, summarise: summarise, outline: outline };
})();
