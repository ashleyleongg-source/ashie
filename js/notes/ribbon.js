/* =====================================================================
   Komorebi — Study Notes ribbon (notes.html)
   The tab row (Home, Insert, Draw, View, Review, Study Tools, plus Table
   and Picture while one is selected) and the open tab's tools. Tools are
   described as data and registered by home.js, insert.js, ink.js, view.js,
   review.js and study.js; this file draws them, keeps their state in step
   with the selection, moves those that don't fit into a "More" menu, and
   provides the shared popovers, tooltips, side panel and shortcuts.

   A tool: { id, label, icon | text, keys, prio, type, run, menu, pressed,
             disabled, value, width, render, update, always }
     type   button (run) · toggle (run, pressed) · split (run + menu)
            menu (menu) · select (menu, value: the label shown) · custom (render, update)
     prio   1 stays longest · 2 · 3 goes to More first · 4 always in More
     menu   function (close) → [items] or an element
            item: { label, icon, keys, run, checked, disabled, swatch, font, hint } · { sep } · { header } · { node }
     always the tool works with no page open
   ===================================================================== */
(function () {
  "use strict";

  var NB = window.NB;
  if (!NB) return;
  var $ = NB.$, $$ = NB.$$, el = NB.el;
  var SVG_NS = "http://www.w3.org/2000/svg";
  var MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform);

  /* ---------- preferences shared by the tools (view, ink, ribbon) ---------- */
  var PREFS_KEY = "komorebi.notes.prefs.v1";
  var prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch (e) { prefs = {}; }
  function savePrefs() { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* not essential */ } }

  /* ---------- line icons, 24 × 24, drawn with the current colour ---------- */
  var S = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
  function g(inner) { return "<g " + S + ">" + inner + "</g>"; }
  function txt(t, extra) { return '<text x="12" y="17" text-anchor="middle" font-size="15" fill="currentColor" stroke="none" ' + (extra || "") + ">" + t + "</text>"; }
  var I = {
    caret: g('<path d="M7 10l5 5 5-5"/>'),
    more: '<g fill="currentColor"><circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/></g>',
    x: g('<path d="M7 7l10 10M17 7L7 17"/>'),
    check: g('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    plus: g('<path d="M12 6v12M6 12h12"/>'),
    minus: g('<path d="M6 12h12"/>'),
    undo: g('<path d="M9 7L5 11l4 4"/><path d="M5 11h9a5 5 0 010 10h-2"/>'),
    redo: g('<path d="M15 7l4 4-4 4"/><path d="M19 11h-9a5 5 0 000 10h2"/>'),
    paste: g('<path d="M9 4.5h6v3H9z"/><path d="M15 6h2.5a1 1 0 011 1v12.5a1 1 0 01-1 1h-11a1 1 0 01-1-1V7a1 1 0 011-1H9"/><path d="M9 12h6M9 15.5h4"/>'),
    cut: g('<circle cx="7" cy="17" r="2.6"/><circle cx="17" cy="17" r="2.6"/><path d="M8.8 15L17 4M15.2 15L7 4"/>'),
    copy: g('<rect x="8.5" y="8.5" width="11" height="11" rx="1.6"/><path d="M15.5 8.5V6a1.5 1.5 0 00-1.5-1.5H6A1.5 1.5 0 004.5 6v8A1.5 1.5 0 006 15.5h2.5"/>'),
    painter: g('<rect x="5" y="4" width="13" height="5" rx="1.2"/><path d="M18 6.5h1.5v4.5H12v3"/><path d="M10.8 14h2.4v6.5h-2.4z"/>'),
    strike: g('<path d="M5 12h14"/><path d="M16 7.5c-.7-1.6-2.3-2.5-4.2-2.5-2.4 0-4 1.3-4 3.1 0 1.2.7 2.1 2.2 2.8"/><path d="M8 16.3c.6 1.7 2.2 2.7 4.3 2.7 2.6 0 4.3-1.4 4.3-3.3 0-.6-.1-1.1-.4-1.6"/>'),
    sup: g('<path d="M4 8l8 10M12 8l-8 10"/><path d="M15.5 7.2c.3-1 1.1-1.6 2.1-1.6 1.1 0 1.9.7 1.9 1.7 0 1.6-2.4 2.4-4 4.2h4.2"/>'),
    sub: g('<path d="M4 6l8 10M12 6L4 16"/><path d="M15.5 14.2c.3-1 1.1-1.6 2.1-1.6 1.1 0 1.9.7 1.9 1.7 0 1.6-2.4 2.4-4 4.2h4.2"/>'),
    fontColor: g('<path d="M7 16L12 4l5 12M8.7 12h6.6"/>'),
    highlight: g('<path d="M14.5 4.5l5 5-8 8h-5v-5z"/><path d="M6.5 12.5l5 5"/>'),
    bullets: g('<path d="M10 7h10M10 12h10M10 17h10"/>') + '<g fill="currentColor"><circle cx="5.2" cy="7" r="1.2"/><circle cx="5.2" cy="12" r="1.2"/><circle cx="5.2" cy="17" r="1.2"/></g>',
    numbered: g('<path d="M10.5 7h9.5M10.5 12h9.5M10.5 17h9.5"/><path d="M4.5 5.5l1.2-.8v4.3M4.3 13.2c0-.9.6-1.4 1.3-1.4s1.3.5 1.3 1.2c0 1-1.3 1.6-2.6 2.9h2.7"/>'),
    checklist: g('<rect x="3.8" y="4.5" width="5.5" height="5.5" rx="1"/><path d="M5 7.3l1.3 1.3 2.2-2.4"/><rect x="3.8" y="14" width="5.5" height="5.5" rx="1"/><path d="M12.5 7.3H20M12.5 16.8H20"/>'),
    alignLeft: g('<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'),
    alignCenter: g('<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'),
    alignRight: g('<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'),
    alignJustify: g('<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>'),
    indent: g('<path d="M10 6h10M10 10h10M10 14h10M4 18h16"/><path d="M4 8l3 2.5L4 13"/>'),
    outdent: g('<path d="M10 6h10M10 10h10M10 14h10M4 18h16"/><path d="M7 8l-3 2.5L7 13"/>'),
    crop: g('<path d="M7 3v12.5a1.5 1.5 0 0 0 1.5 1.5H21"/><path d="M3 7h12.5A1.5 1.5 0 0 1 17 8.5V21"/>'),
    moveUp: g('<path d="M12 19V5M6.5 10.5L12 5l5.5 5.5"/>'),
    moveDown: g('<path d="M12 5v14M6.5 13.5L12 19l5.5-5.5"/>'),
    sortAZ: g('<path d="M7 5v14M4 16l3 3 3-3"/>') + txt("A", 'x="16" y="10" font-size="8"') + txt("Z", 'x="16" y="20" font-size="8"'),
    restart: g('<path d="M5 12a7 7 0 1 0 2.1-5"/><path d="M5 4.5V8h3.5"/>') + txt("1", 'font-size="8" y="15"'),
    unlist: g('<path d="M9.5 7h10M9.5 12h10M9.5 17h10"/><path d="M3.5 5l4 4M7.5 5l-4 4"/>'),
    checkAll: g('<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8 12.3l2.8 2.8L16.3 9"/>'),
    paraSpacing: g('<path d="M4 4h16M4 20h16M7 9.5h10M7 14.5h10"/><path d="M12 5.5v1.5M12 17v1.5" stroke-dasharray="1.2 1.2"/>'),
    spacing: g('<path d="M10 6h10M10 12h10M10 18h10"/><path d="M5.5 4v16M3.5 6l2-2 2 2M3.5 18l2 2 2-2"/>'),
    clear: g('<path d="M8 5h11M13.5 5L10 19"/><path d="M4 14l6 6M10 14l-6 6"/>'),
    tag: g('<path d="M4 4.5h7.5l8 8-7 7-8-8z"/><circle cx="8.3" cy="8.8" r="1.3"/>'),
    star: g('<path d="M12 4l2.4 5 5.4.7-4 3.7 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.7 5.4-.7z"/>'),
    question: g('<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 114 2c-.9.6-1.6 1.1-1.6 2.2"/><circle cx="12" cy="16.9" r=".4" fill="currentColor"/>'),
    idea: g('<path d="M9 17.5h6M10 20.5h4"/><path d="M12 3.5a6 6 0 00-3.5 10.9c.4.3.5.7.5 1.1v.5h6v-.5c0-.4.2-.8.5-1.1A6 6 0 0012 3.5z"/>'),
    bookmark: g('<path d="M7 4h10v16l-5-3.5L7 20z"/>'),
    styles: g('<path d="M5 18L10 5l5 13M6.8 13.5h6.4"/><path d="M16 10h4M16 14h4M17 18h3"/>'),
    table: g('<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M3.5 10h17M3.5 14.5h17M9.5 5v14M15 5v14"/>'),
    image: g('<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 3.5 3 3-2.5 4.5 4"/>'),
    clip: g('<path d="M19 11.5l-7.3 7.3a4.5 4.5 0 01-6.4-6.4l7.6-7.6a3 3 0 014.2 4.2l-7.4 7.4a1.5 1.5 0 01-2.1-2.1L14.4 7.5"/>'),
    pdf: g('<path d="M6.5 3.5h7l4 4v13h-11z"/><path d="M13.5 3.5v4h4"/>') + '<text x="12" y="17.3" text-anchor="middle" font-size="5.6" font-weight="700" fill="currentColor">PDF</text>',
    media: g('<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M10 9.3v5.4l4.6-2.7z"/>'),
    mic: g('<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3"/>'),
    link: g('<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1.3 1.3"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1.3-1.3"/>'),
    equation: g('<path d="M17 5H7l5.5 7L7 19h10"/>'),
    symbol: g('<path d="M5.5 19h4v-2.3a6.2 6.2 0 115 0V19h4"/>'),
    code: g('<path d="M8.5 7.5L4 12l4.5 4.5M15.5 7.5L20 12l-4.5 4.5M13.5 5l-3 14"/>'),
    textbox: g('<rect x="3.5" y="5" width="17" height="14" rx="1.5" stroke-dasharray="2.4 2"/><path d="M8.5 9h7M12 9v6.5"/>'),
    callout: g('<path d="M5 4.5h14a1.5 1.5 0 011.5 1.5v9a1.5 1.5 0 01-1.5 1.5h-8l-4 3.5v-3.5H5A1.5 1.5 0 013.5 15V6A1.5 1.5 0 015 4.5z"/><path d="M12 8v3.5"/><circle cx="12" cy="13.6" r=".4" fill="currentColor"/>'),
    divider: g('<path d="M3.5 12h17"/><path d="M7 7.5h10M7 16.5h10" opacity=".45"/>'),
    shapes: g('<rect x="3.5" y="11" width="8" height="8" rx="1"/><circle cx="16" cy="8" r="4.5"/><path d="M14 19.5l3.5-6 3.5 6z"/>'),
    canvas: g('<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M7 15c2-4 3.5-5 5-3s3 1.5 5-2"/>'),
    calendar: g('<rect x="4" y="5.5" width="16" height="14.5" rx="1.8"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M8 13.5h2M14 13.5h2M8 16.8h2"/>'),
    type: g('<path d="M9 5h6M12 5v14M9 19h6"/>'),
    select: g('<path d="M6 4l12 7.2-5.2 1.2L10.4 18z"/>'),
    lasso: g('<path d="M12 4.5c4.7 0 8 2.3 8 5.3s-3.3 5.2-8 5.2-8-2.3-8-5.2 3.3-5.3 8-5.3z" stroke-dasharray="2.6 2.1"/><path d="M7.5 14c-1 1.4-.8 3.6 1.4 3.9 1.5.2 2 1 1.6 2.6"/>'),
    pen: g('<path d="M15.5 4.5l4 4L9 19l-5 1 1-5z"/><path d="M13.5 6.5l4 4"/>'),
    marker: g('<path d="M14 4l6 6-7.5 7.5H8v-4.5z"/><path d="M8 13l-3.5 3.5V20H8l2-2"/>'),
    eraser: g('<path d="M4.5 15.5L14 6l6 6-7.5 7.5H8.5z"/><path d="M9.2 10.3l6 6M8.5 19.5h11"/>'),
    ruler: g('<path d="M3 15.5L15.5 3 21 8.5 8.5 21z"/><path d="M7 11.5l2 2M9.5 9l1.3 1.3M12 6.5l2 2M14.5 4l1.3 1.3M4.5 14l1.3 1.3"/>'),
    line: g('<path d="M5 19L19 5"/>'),
    arrow: g('<path d="M5 19L19 5M11 5h8v8"/>'),
    rect: g('<rect x="4" y="6" width="16" height="12" rx="1"/>'),
    ellipse: g('<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>'),
    triangle: g('<path d="M12 4.5l8.5 15h-17z"/>'),
    touch: g('<path d="M9.5 11V5.8a1.6 1.6 0 013.2 0V11"/><path d="M12.7 10.2a1.6 1.6 0 013.2 0v1.4a1.6 1.6 0 013.1.4v3.2c0 3.2-2.4 5.3-5.6 5.3h-.6c-2 0-3.3-.7-4.5-2.2l-3-3.8a1.6 1.6 0 012.4-2l1.3 1.4"/>'),
    trash: g('<path d="M5 7h14M10 7V4.8h4V7M7 7l1 12.5h8L17 7M10.3 10.5v6M13.7 10.5v6"/>'),
    fullscreen: g('<path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15"/>'),
    focus: g('<circle cx="12" cy="12" r="3.2"/><path d="M4.5 9V6a1.5 1.5 0 011.5-1.5h3M15 4.5h3A1.5 1.5 0 0119.5 6v3M19.5 15v3a1.5 1.5 0 01-1.5 1.5h-3M9 19.5H6A1.5 1.5 0 014.5 18v-3"/>'),
    sections: g('<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M8.5 5v14"/><path d="M5.3 8.5h1.6M5.3 11h1.6" opacity=".7"/>'),
    pages: g('<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M8 5v14M12.5 5v14"/>'),
    bucket: g('<path d="M11 4l7 7-6.5 6.5a1.5 1.5 0 01-2.1 0l-4.9-4.9a1.5 1.5 0 010-2.1z"/><path d="M5 11.5h12.5"/><path d="M19.5 14.5s1.5 2 1.5 3a1.5 1.5 0 01-3 0c0-1 1.5-3 1.5-3z"/>'),
    paper: g('<rect x="5" y="3.5" width="14" height="17" rx="1.5"/><path d="M8 8h8M8 11.5h8M8 15h8"/>'),
    zoomIn: g('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M8 10.5h5M10.5 8v5"/>'),
    zoomOut: g('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M8 10.5h5"/>'),
    fitWidth: g('<path d="M4 5v14M20 5v14M7.5 12h9M10 9.5L7.5 12l2.5 2.5M14 9.5l2.5 2.5-2.5 2.5"/>'),
    back: g('<path d="M10 6l-6 6 6 6M4 12h16"/>'),
    forward: g('<path d="M14 6l6 6-6 6M20 12H4"/>'),
    history: g('<path d="M4.5 12a7.5 7.5 0 101.9-5"/><path d="M4 4.5v3.5h3.5M12 8v4.5l3 2"/>'),
    moon: g('<path d="M19 14.5A7.5 7.5 0 019.5 5a7.5 7.5 0 109.5 9.5z"/>'),
    spell: g('<path d="M3.5 14l3-8 3 8M4.6 11.5h3.8"/><path d="M11 6v8h2.5a2 2 0 000-4H11M13.5 10a2 2 0 000-4H11"/><path d="M14 17.5l2.5 2.5 4.5-5"/>'),
    find: g('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>'),
    replace: g('<path d="M4 7h10l-3-3M20 17H10l3 3"/><path d="M17 4v7M7 13v7" opacity=".5"/>'),
    book: g('<path d="M12 6.5C10 5 7.5 4.5 4 4.8v13.5c3.5-.3 6 .2 8 1.7 2-1.5 4.5-2 8-1.7V4.8c-3.5-.3-6 .2-8 1.7zM12 6.5V20"/>'),
    thesaurus: g('<path d="M4 6h9M4 10h6"/><path d="M14 12l3-3 3 3M17 9v10"/><path d="M4 14h6M4 18h9"/>'),
    translate: g('<path d="M4 6h9M8.5 4v2M6 6c.8 3 3 5.5 6 7M11 6c-.8 3-3 5.5-6.5 7"/><path d="M12.5 20l3.5-9 3.5 9M13.8 17h4.4"/>'),
    speaker: g('<path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/>'),
    comment: g('<path d="M5 5h14a1.5 1.5 0 011.5 1.5v9A1.5 1.5 0 0119 17h-7l-4.5 3.5V17H5a1.5 1.5 0 01-1.5-1.5v-9A1.5 1.5 0 015 5z"/><path d="M12 8.5v5M9.5 11h5"/>'),
    comments: g('<path d="M4.5 4.5h11A1.5 1.5 0 0117 6v6.5A1.5 1.5 0 0115.5 14H10l-3.5 3v-3h-2A1.5 1.5 0 013 12.5V6a1.5 1.5 0 011.5-1.5z"/><path d="M17 8h2.5A1.5 1.5 0 0121 9.5V16a1.5 1.5 0 01-1.5 1.5h-1V20L15 17.5h-4.5"/>'),
    versions: g('<rect x="7" y="7" width="12.5" height="13" rx="1.5"/><path d="M4.5 16V5.5A1.5 1.5 0 016 4h9.5"/><path d="M10 11h6.5M10 14h6.5M10 17h4"/>'),
    summary: g('<path d="M4.5 6h15M4.5 10h15M4.5 14h9"/><path d="M15.5 17.5l2 2 3.5-4"/>'),
    explain: g('<path d="M9 17.5h6M10 20.5h4"/><path d="M12 3.5a6 6 0 00-3.5 10.9c.4.3.5.7.5 1.1v.5h6v-.5c0-.4.2-.8.5-1.1A6 6 0 0012 3.5z"/><path d="M12 7.5v3.5M10.3 9.3h3.4"/>'),
    cards: g('<rect x="3.5" y="7" width="13" height="10" rx="1.6"/><path d="M7 4.5h11a2 2 0 012 2V14"/><path d="M7 12h6"/>'),
    mcq: g('<circle cx="6" cy="7" r="2"/><circle cx="6" cy="17" r="2"/><circle cx="6" cy="7" r=".5" fill="currentColor"/><path d="M10.5 7h9M10.5 17h9"/>'),
    short: g('<path d="M4.5 6.5h9M4.5 10.5h6"/><path d="M4.5 16.5h15" stroke-dasharray="2 2"/><path d="M15.5 9a2.2 2.2 0 113.4 1.8c-.7.4-1.2.8-1.2 1.6"/>'),
    revision: g('<path d="M6.5 3.5h7l4 4v13h-11z"/><path d="M13.5 3.5v4h4M9 12h6M9 15h4"/><path d="M15.5 16.5l1.5 1.5 3-3.5"/>'),
    compare: g('<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M12 5v14M3.5 9.5h17"/>'),
    mindmap: g('<circle cx="12" cy="12" r="2.6"/><circle cx="5" cy="5.5" r="1.8"/><circle cx="19" cy="5.5" r="1.8"/><circle cx="5" cy="18.5" r="1.8"/><circle cx="19" cy="18.5" r="1.8"/><path d="M10 10L6.3 6.8M14 10l3.7-3.2M10 14l-3.7 3.2M14 14l3.7 3.2"/>'),
    definition: g('<path d="M5 4.5h11.5a2 2 0 012 2v13H7a2 2 0 01-2-2z"/><path d="M5 17.5a2 2 0 012-2h11.5M9 8.5h6M9 11.5h4"/>'),
    target: g('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>'),
    recall: g('<path d="M3.5 12s3-6 8.5-6 8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6z"/><path d="M4.5 19.5l15-15"/>'),
    rowAbove: g('<rect x="4" y="11" width="16" height="9" rx="1.3"/><path d="M4 15.5h16M12 3.5v5M9.5 6h5"/>'),
    rowBelow: g('<rect x="4" y="4" width="16" height="9" rx="1.3"/><path d="M4 8.5h16M12 15.5v5M9.5 18h5"/>'),
    colLeft: g('<rect x="11" y="4" width="9" height="16" rx="1.3"/><path d="M15.5 4v16M6 9.5v5M3.5 12h5"/>'),
    colRight: g('<rect x="4" y="4" width="9" height="16" rx="1.3"/><path d="M8.5 4v16M18 9.5v5M15.5 12h5"/>'),
    delRow: g('<rect x="4" y="8" width="16" height="8" rx="1.3"/><path d="M9.5 10l5 4M14.5 10l-5 4"/>'),
    delCol: g('<rect x="8" y="4" width="8" height="16" rx="1.3"/><path d="M10 9.5l4 5M14 9.5l-4 5"/>'),
    header: g('<rect x="4" y="5" width="16" height="14" rx="1.3"/><path d="M4 9.5h16" stroke-width="2.6"/><path d="M4 14h16M12 9.5V19"/>'),
    imgLeft: g('<rect x="4" y="6" width="8" height="7" rx="1"/><path d="M15 7h5M15 11h5M4 16.5h16"/>'),
    imgCenter: g('<rect x="8" y="5" width="8" height="7" rx="1"/><path d="M4 15.5h16M7 19h10"/>'),
    imgRight: g('<rect x="12" y="6" width="8" height="7" rx="1"/><path d="M4 7h5M4 11h5M4 16.5h16"/>'),
    resize: g('<path d="M14 4.5h5.5V10M10 19.5H4.5V14M19.5 4.5l-6 6M4.5 19.5l6-6"/>'),
    alt: g('<rect x="3.5" y="5" width="17" height="14" rx="2"/>') + '<text x="12" y="15.3" text-anchor="middle" font-size="6.5" font-weight="700" fill="currentColor">ALT</text>',
    dot: '<circle cx="12" cy="12" r="2" fill="currentColor"/>'
  };
  function icon(name) {
    var s = document.createElementNS(SVG_NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("class", "icon");
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = I[name] || I.dot;
    return s;
  }

  /* ---------- keyboard shortcuts: ⌘ on a Mac, Ctrl elsewhere ---------- */
  function keyText(k) {
    if (!k) return "";
    var parts = k.split("+").map(function (p) { return { ArrowUp: "↑", ArrowDown: "↓" }[p] || p; });
    if (MAC) return parts.map(function (p) { return { Mod: "⌘", Shift: "⇧", Alt: "⌥" }[p] || p; }).join("");
    return parts.map(function (p) { return p === "Mod" ? "Ctrl" : p; }).join("+");
  }
  var CODES = { Equal: "=", Minus: "-", BracketLeft: "[", BracketRight: "]", Backslash: "\\", Period: ".", Comma: ",", Slash: "/", Semicolon: ";", Quote: "'", Backquote: "`", Enter: "Enter", Space: "Space", Escape: "Esc", ArrowUp: "ArrowUp", ArrowDown: "ArrowDown" };
  function comboOf(e) {
    var key = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5) : /^F\d+$/.test(e.code) ? e.code : CODES[e.code];
    if (!key) return null;
    var mod = MAC ? e.metaKey : e.ctrlKey;
    if (MAC && e.ctrlKey) return null;
    return (mod ? "Mod+" : "") + (e.altKey ? "Alt+" : "") + (e.shiftKey ? "Shift+" : "") + key;
  }
  var shortcuts = {};
  function shortcut(keys, run, opts) {
    (Array.isArray(keys) ? keys : [keys]).forEach(function (k) { shortcuts[k] = { run: run, opts: opts || {} }; });
  }
  document.addEventListener("keydown", function (e) {
    var combo = comboOf(e);
    if (!combo) return;
    var sc = shortcuts[combo];
    if (!sc) return;
    var t = e.target;
    var inNote = NB.inDoc(t);
    var inField = t && t.closest && t.closest("input, textarea, select, [contenteditable='true']") && !inNote;
    if (inField && !sc.opts.anywhere) return;
    if (!inNote && !sc.opts.anywhere && !(t === document.body || (t.closest && t.closest(".nb-ribbon, .nb-pop")))) return;
    if (!NB.loaded && !sc.opts.always) return;
    e.preventDefault();
    e.stopPropagation();
    closePopover();
    sc.run(e);
    refreshSoon();
  }, true);

  /* ---------- tooltips ---------- */
  var tip = el("div", { class: "nb-tip", role: "tooltip", id: "nb-tip" });
  tip.hidden = true;
  document.body.appendChild(tip);
  var tipTimer = 0, tipFor = null;
  function showTip(target) {
    tipFor = target;
    tip.textContent = "";
    tip.appendChild(document.createTextNode(target.getAttribute("data-tip")));
    var keys = target.getAttribute("data-keys");
    if (keys) tip.appendChild(el("span", { class: "nb-tip__keys", text: keys }));
    var hint = target.getAttribute("data-hint");
    if (hint) tip.appendChild(el("span", { class: "nb-tip__hint", text: hint }));
    tip.hidden = false;
    var r = target.getBoundingClientRect();
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var left = Math.max(6, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 6));
    var top = r.bottom + 6;
    if (top + h > window.innerHeight - 6) top = r.top - h - 6;
    tip.style.left = left + "px";
    tip.style.top = top + "px";
  }
  function hideTip() { clearTimeout(tipTimer); tip.hidden = true; tipFor = null; }
  document.addEventListener("mouseover", function (e) {
    var t = e.target.closest && e.target.closest("[data-tip]");
    if (t === tipFor) return;
    hideTip();
    if (t && !(pop && pop.anchor === t)) tipTimer = setTimeout(function () { showTip(t); }, 450);
  });
  document.addEventListener("focusin", function (e) {
    var t = e.target.closest && e.target.closest("[data-tip]");
    hideTip();
    if (t && t.matches(":focus-visible")) showTip(t);
  });
  document.addEventListener("mousedown", hideTip, true);
  document.addEventListener("scroll", hideTip, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") hideTip(); });

  /* ---------- popovers: menus and small panels under a button ----------
     They never take the note's selection: clicks inside them don't move
     focus, except into their own fields. */
  var pop = null;
  function closePopover(toNote) {
    if (!pop) return;
    var p = pop;
    pop = null;
    p.box.remove();
    if (p.anchor) p.anchor.setAttribute("aria-expanded", "false");
    if (p.onclose) p.onclose();
    if (toNote === "anchor" && p.anchor && document.body.contains(p.anchor)) p.anchor.focus();
    else if (toNote && NB.loaded) NB.restore();
  }
  function placePopover(box, anchor) {
    var r = anchor.getBoundingClientRect();
    box.style.left = "0px";
    box.style.top = "0px";
    var w = box.offsetWidth, h = box.offsetHeight;
    var left = Math.max(6, Math.min(r.left, window.innerWidth - w - 8));
    var top = r.bottom + 4;
    if (top + h > window.innerHeight - 8 && r.top - h - 4 > 8) top = r.top - h - 4;
    box.style.left = left + "px";
    box.style.top = Math.max(6, top) + "px";
    box.style.maxHeight = Math.max(160, window.innerHeight - Math.max(6, top) - 10) + "px";
  }
  function popover(anchor, content, opts) {
    opts = opts || {};
    closePopover();
    hideTip();
    var box = el("div", { class: "nb-pop" + (opts.wide ? " nb-pop--wide" : "") + (opts.className ? " " + opts.className : ""), role: opts.role || "dialog", "aria-label": opts.label || null });
    box.appendChild(content);
    document.body.appendChild(box);
    box.addEventListener("mousedown", function (e) {
      if (!e.target.closest("input, textarea, select, label, [contenteditable='true']")) e.preventDefault();
    });
    pop = { box: box, anchor: anchor, onclose: opts.onclose || null };
    if (anchor) anchor.setAttribute("aria-expanded", "true");
    placePopover(box, anchor || NB.ribbonEl);
    if (opts.keyboard) {
      var first = box.querySelector("button:not([disabled]), input, select, textarea");
      if (first) first.focus({ preventScroll: true });
    }
    return { box: box, close: closePopover, place: function () { placePopover(box, anchor); } };
  }
  document.addEventListener("mousedown", function (e) {
    if (pop && !pop.box.contains(e.target) && !(pop.anchor && pop.anchor.contains(e.target))) closePopover();
  });
  window.addEventListener("resize", function () { closePopover(); });
  document.addEventListener("keydown", function (e) {
    if (!pop) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      var kb = pop.box.contains(document.activeElement);
      closePopover(kb ? "anchor" : true);
      return;
    }
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && pop.box.querySelector(".nb-pop__menu")) {
      var items = $$(".nb-pop__item:not([disabled])", pop.box);
      if (!items.length) return;
      var i = items.indexOf(document.activeElement);
      if (i < 0 && document.activeElement && pop.box.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      e.preventDefault();
      items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
    }
  }, true);

  // a menu of items; checked items show a tick
  function menuList(items, close) {
    var list = el("div", { class: "nb-pop__menu", role: "menu" });
    (items || []).forEach(function (it) {
      if (!it) return;
      if (it.sep) { list.appendChild(el("div", { class: "nb-pop__sep", role: "separator" })); return; }
      if (it.header) { list.appendChild(el("div", { class: "nb-pop__head", text: it.header })); return; }
      if (it.note) { list.appendChild(el("p", { class: "nb-pop__note", text: it.note })); return; }
      if (it.node) { list.appendChild(it.node); return; }
      var hasCheck = it.checked !== undefined;
      var b = el("button", {
        type: "button", class: "nb-pop__item", role: hasCheck ? "menuitemcheckbox" : "menuitem",
        "aria-checked": hasCheck ? String(!!it.checked) : null, disabled: it.disabled ? true : null, title: it.title || null
      });
      if (hasCheck) { var c = el("span", { class: "nb-pop__check" }); if (it.checked) c.appendChild(icon("check")); b.appendChild(c); }
      if (it.swatch) b.appendChild(el("span", { class: "nb-swatch" + (it.swatch === "none" ? " nb-swatch--none" : ""), style: it.swatch === "none" ? null : "background:" + it.swatch }));
      else if (it.icon) b.appendChild(icon(it.icon));
      var label = el("span", { class: "nb-pop__label", text: it.label });
      if (it.font) label.style.fontFamily = it.font;
      if (it.style) Object.keys(it.style).forEach(function (k) { label.style[k] = it.style[k]; });
      b.appendChild(label);
      if (it.hint) b.appendChild(el("span", { class: "nb-pop__hint", text: it.hint }));
      if (it.keys) b.appendChild(el("span", { class: "nb-pop__keys", text: keyText(it.keys) }));
      b.addEventListener("click", function () {
        if (it.keep) { it.run(b); refreshSoon(); return; }
        close();
        it.run();
        refreshSoon();
      });
      list.appendChild(b);
    });
    return list;
  }

  // a grid of colours, with Automatic / No colour and a custom colour picker
  function swatches(opts) {
    var wrap = el("div", { class: "nb-swatches" });
    if (opts.none) {
      var n = el("button", { type: "button", class: "nb-pop__item nb-swatches__none" }, [el("span", { class: "nb-swatch nb-swatch--none" }), el("span", { text: opts.none })]);
      n.addEventListener("click", function () { opts.pick(opts.noneValue || "none"); });
      wrap.appendChild(n);
    }
    var grid = el("div", { class: "nb-swatches__grid", role: "group", "aria-label": opts.label || "Colours" });
    opts.colors.forEach(function (c) {
      var b = el("button", { type: "button", class: "nb-swatches__c" + (opts.current && c[0].toLowerCase() === String(opts.current).toLowerCase() ? " is-on" : ""), "data-tip": c[1], "aria-label": c[1], style: "background:" + c[0] });
      b.addEventListener("click", function () { opts.pick(c[0]); });
      grid.appendChild(b);
    });
    wrap.appendChild(grid);
    if (opts.custom !== false) {
      var input = el("input", { type: "color", value: /^#[0-9a-f]{6}$/i.test(opts.current || "") ? opts.current : "#7a4c42", "aria-label": "Custom colour" });
      var lab = el("label", { class: "nb-swatches__custom" }, [input, el("span", { text: "Custom colour…" })]);
      input.addEventListener("change", function () { opts.pick(input.value, true); });
      wrap.appendChild(lab);
    }
    return wrap;
  }

  /* ---------- the side panel (Find, Comments, History, study tools…) ---------- */
  var side = $("#nb-side"), panelState = null;
  function panel(id, title, build, opts) {
    opts = opts || {};
    if (panelState && panelState.id === id && opts.toggle !== false) { closePanel(); return null; }
    closePanel();
    side.textContent = "";
    side.hidden = false;
    var close = el("button", { type: "button", class: "nb-side__close", "aria-label": "Close " + title, "data-tip": "Close" }, [icon("x")]);
    close.addEventListener("click", function () { closePanel(true); });
    var head = el("div", { class: "nb-side__head" }, [el("h2", { id: "nb-side-h", text: title }), close]);
    var body = el("div", { class: "nb-side__body" });
    side.appendChild(head);
    side.appendChild(body);
    panelState = { id: id, body: body, head: head, onclose: null, setTitle: function (t) { head.querySelector("h2").textContent = t; } };
    build(body, panelState);
    NB.emit("panel");
    refreshSoon();
    return panelState;
  }
  function closePanel(toNote) {
    if (!panelState) return;
    var p = panelState;
    panelState = null;
    if (p.onclose) p.onclose();
    side.hidden = true;
    side.textContent = "";
    NB.emit("panel");
    refreshSoon();
    if (toNote && NB.loaded) NB.restore();
  }
  function panelOpen(id) { return !!panelState && panelState.id === id; }
  side.addEventListener("keydown", function (e) { if (e.key === "Escape" && !pop) { e.preventDefault(); closePanel(true); } });

  /* ---------- tabs, groups and tools ---------- */
  var tabs = [], tabById = {}, toolById = {};
  function tab(id, label, opts) {
    var t = { id: id, label: label, groups: [], when: opts && opts.when, parent: opts && opts.parent };
    tabs.push(t);
    tabById[id] = t;
    return t;
  }
  function group(tabId, id, label) {
    var gr = { id: id, label: label, tools: [] };
    tabById[tabId].groups.push(gr);
    return gr;
  }
  function tool(tabId, groupId, def) {
    var gr = tabById[tabId].groups.filter(function (x) { return x.id === groupId; })[0] || group(tabId, groupId, "");
    def.type = def.type || "button";
    def.prio = def.prio || 2;
    def.tab = tabId;
    gr.tools.push(def);
    toolById[def.id] = def;
    if (def.keys && def.run && !def.noShortcut) shortcut(def.keys, function () { if (!isDisabled(def)) def.run(); }, { always: def.always });
    return def;
  }
  tab("home", "Home");
  tab("insert", "Insert");
  tab("draw", "Draw");
  tab("view", "View");
  tab("review", "Review");
  tab("study", "Study Tools");

  var tabsEl = $("#nb-tabs"), toolsEl = $("#nb-tools"), ribbon = NB.ribbonEl, foldBtn = $("#nb-ribbon-fold");
  var active = tabById[prefs.tab] && !tabById[prefs.tab].when ? prefs.tab : "home";
  var shown = [];          // { def, node } for the open tab
  var moreBtn = null, overflow = [];

  function isDisabled(def) {
    if (!NB.loaded && !def.always) return true;
    return def.disabled ? !!def.disabled() : false;
  }
  function visibleTabs() { return tabs.filter(function (t) { return !t.when || t.when(); }); }

  function renderTabs() {
    tabsEl.textContent = "";
    visibleTabs().forEach(function (t) {
      var b = el("button", {
        type: "button", role: "tab", class: "nb-tab" + (t.when ? " nb-tab--context" : ""), id: "nb-tab-" + t.id, "data-tab": t.id,
        "aria-selected": String(t.id === active), "aria-controls": "nb-tools", tabindex: t.id === active ? "0" : "-1", text: t.label
      });
      tabsEl.appendChild(b);
    });
    toolsEl.setAttribute("aria-labelledby", "nb-tab-" + active);
  }
  tabsEl.addEventListener("mousedown", function (e) { if (e.target.closest("[data-tab]")) e.preventDefault(); });
  tabsEl.addEventListener("click", function (e) {
    var b = e.target.closest("[data-tab]");
    if (!b) return;
    if (prefs.collapsed) setCollapsed(false);
    select(b.dataset.tab);
  });
  tabsEl.addEventListener("keydown", function (e) {
    var list = $$("[data-tab]", tabsEl), i = list.indexOf(document.activeElement);
    if (i < 0) return;
    var j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : null;
    if (j === null) return;
    e.preventDefault();
    j = (j + list.length) % list.length;
    select(list[j].dataset.tab);
    var nb = $('[data-tab="' + list[j].dataset.tab + '"]', tabsEl);
    if (nb) nb.focus();
  });
  function select(id) {
    if (!tabById[id]) return;
    active = id;
    if (!tabById[id].when) { prefs.tab = id; savePrefs(); }
    closePopover();
    renderTabs();
    renderTools();
  }

  function toolButton(def, extraClass) {
    var keys = def.keys ? keyText(def.keys) : "";
    var b = el("button", {
      type: "button", class: "nb-rb" + (extraClass ? " " + extraClass : "") + (def.text ? " nb-rb--text" : ""),
      "aria-label": def.label, "data-tip": def.label, "data-keys": keys || null, "data-hint": def.hint || null,
      "aria-keyshortcuts": def.keys ? def.keys.replace("Mod", MAC ? "Meta" : "Control") : null
    });
    if (def.text) b.appendChild(el("span", { class: "nb-rb__text", text: def.text, style: def.textStyle || null }));
    else b.appendChild(icon(def.icon));
    if (def.bar) b.appendChild(el("span", { class: "nb-rb__bar" }));
    return b;
  }
  function openToolMenu(def, anchor, keyboard) {
    if (pop && pop.anchor === anchor) { closePopover(); return; }
    var content = def.menu(function () { closePopover(); });
    if (!content) return;
    var node = Array.isArray(content) ? menuList(content, function () { closePopover(); }) : content;
    popover(anchor, node, { keyboard: keyboard, wide: def.wide, label: def.label, role: Array.isArray(content) ? "menu" : "dialog" });
  }
  function buildTool(def) {
    var node;
    if (def.type === "custom") {
      node = def.render();
    } else if (def.type === "select") {
      node = el("button", { type: "button", class: "nb-rsel", "aria-haspopup": "menu", "aria-expanded": "false", "aria-label": def.label, "data-tip": def.label, "data-keys": def.keys ? keyText(def.keys) : null }, [
        el("span", { class: "nb-rsel__v" }), icon("caret")
      ]);
      if (def.width) node.style.width = def.width + "px";
      node.addEventListener("click", function (e) { openToolMenu(def, node, e.detail === 0); });
    } else if (def.type === "split") {
      var main = toolButton(def);
      var caret = el("button", { type: "button", class: "nb-rb nb-rb--caret", "aria-haspopup": "true", "aria-expanded": "false", "aria-label": def.menuLabel || def.label + " options", "data-tip": def.menuLabel || def.label + " options" }, [icon("caret")]);
      node = el("span", { class: "nb-rsplit" }, [main, caret]);
      main.addEventListener("click", function () { def.run(main); refreshSoon(); });
      caret.addEventListener("click", function (e) { openToolMenu(def, caret, e.detail === 0); });
      node._main = main;
    } else if (def.type === "menu") {
      node = toolButton(def, "nb-rb--menu");
      node.setAttribute("aria-haspopup", "true");
      node.setAttribute("aria-expanded", "false");
      node.appendChild(el("span", { class: "nb-rb__caret" }, [icon("caret")]));
      node.addEventListener("click", function (e) { openToolMenu(def, node, e.detail === 0); });
    } else {
      node = toolButton(def);
      if (def.type === "toggle") node.setAttribute("aria-pressed", "false");
      node.addEventListener("click", function () { if (!isDisabled(def)) { def.run(node); refreshSoon(); } });
    }
    node.setAttribute("data-tool", def.id);
    node.setAttribute("data-prio", String(def.prio));
    return node;
  }
  // buttons never take focus from the note on a click
  toolsEl.addEventListener("mousedown", function (e) {
    if (e.target.closest("button")) e.preventDefault();
  });

  function renderTools() {
    toolsEl.textContent = "";
    shown = [];
    var t = tabById[active];
    t.groups.forEach(function (gr, gi) {
      var gEl = el("div", { class: "nb-rg", role: "group", "aria-label": gr.label || null });
      gr.tools.forEach(function (def) {
        var node = buildTool(def);
        gEl.appendChild(node);
        shown.push({ def: def, node: node, group: gr });
      });
      toolsEl.appendChild(gEl);
      if (gi < t.groups.length - 1) toolsEl.appendChild(el("span", { class: "nb-rdiv", "aria-hidden": "true" }));
    });
    moreBtn = el("button", { type: "button", class: "nb-rb nb-rmore", "aria-label": "More tools", "data-tip": "More tools", "aria-haspopup": "menu", "aria-expanded": "false" }, [icon("more")]);
    moreBtn.addEventListener("click", function (e) { openMore(e.detail === 0); });
    toolsEl.appendChild(moreBtn);
    refresh();
    fit();
  }

  // tools that don't fit move into More, least used first
  function fit() {
    if (prefs.collapsed) return;
    var items = shown.slice();
    items.forEach(function (it) { it.node.classList.remove("is-over"); });
    $$(".nb-rg, .nb-rdiv", toolsEl).forEach(function (n) { n.classList.remove("is-over"); });
    overflow = items.filter(function (it) { return it.def.prio >= 4; });
    overflow.forEach(function (it) { it.node.classList.add("is-over"); });
    moreBtn.hidden = false;
    function over() { return toolsEl.scrollWidth > toolsEl.clientWidth + 1; }
    var order = items.filter(function (it) { return it.def.prio < 4; })
      .map(function (it, i) { return { it: it, i: i }; })
      .sort(function (a, b) { return b.it.def.prio - a.it.def.prio || b.i - a.i; });
    var hid = [];
    while (over() && order.length) {
      var next = order.shift().it;
      next.node.classList.add("is-over");
      hid.push(next);
      tidyGroups();
    }
    // fill the gap a wide tool left: bring back any hidden tool that still fits, most important first
    for (var h = hid.length - 2; h >= 0 && hid.length; h--) {
      var back = hid[h];
      back.node.classList.remove("is-over");
      tidyGroups();
      if (over()) { back.node.classList.add("is-over"); tidyGroups(); }
      else hid.splice(h, 1);
    }
    overflow = overflow.concat(hid);
    tidyGroups();
    overflow.sort(function (a, b) { return items.indexOf(a) - items.indexOf(b); });
    moreBtn.hidden = !overflow.length;
  }
  function tidyGroups() {
    $$(".nb-rg", toolsEl).forEach(function (gEl) {
      var all = gEl.children.length && Array.prototype.every.call(gEl.children, function (c) { return c.classList.contains("is-over"); });
      gEl.classList.toggle("is-over", all);
      var div = gEl.nextElementSibling;
      if (div && div.classList.contains("nb-rdiv")) div.classList.toggle("is-over", all);
    });
  }
  if (window.ResizeObserver) new ResizeObserver(function () { requestAnimationFrame(fit); }).observe(toolsEl);

  function openMore(keyboard) {
    if (pop && pop.anchor === moreBtn) { closePopover(); return; }
    var items = [], lastGroup = null;
    overflow.forEach(function (it) {
      var def = it.def;
      if (it.group !== lastGroup) {
        if (items.length) items.push({ sep: true });
        if (it.group.label) items.push({ header: it.group.label });
        lastGroup = it.group;
      }
      var opensMenu = def.type === "menu" || def.type === "select" || def.type === "split" || def.type === "custom";
      items.push({
        label: def.label + (opensMenu ? "…" : ""), icon: def.icon || "dot", keys: def.keys, disabled: isDisabled(def),
        checked: def.type === "toggle" ? !!(def.pressed && def.pressed()) : undefined,
        run: function () {
          if (opensMenu && def.menu) setTimeout(function () { openToolMenu(def, moreBtn, keyboard); }, 0);
          else if (def.run) def.run(moreBtn);
        }
      });
    });
    var node = menuList(items, function () { closePopover(); });
    popover(moreBtn, node, { keyboard: keyboard, role: "menu", label: "More tools" });
  }

  /* ---------- keeping the tools in step with the selection ---------- */
  var refreshQueued = false;
  function refreshSoon() {
    if (refreshQueued) return;
    refreshQueued = true;
    requestAnimationFrame(function () { refreshQueued = false; refresh(); });
  }
  var lastTabs = "";
  function refresh() {
    ribbon.classList.toggle("is-off", !NB.loaded);
    var vis = visibleTabs().map(function (t) { return t.id; }).join(",");
    if (vis !== lastTabs) {
      lastTabs = vis;
      if (vis.split(",").indexOf(active) < 0) { active = tabById[active].parent || "home"; renderTabs(); renderTools(); return; }
      renderTabs();
    }
    shown.forEach(function (it) {
      var def = it.def, node = it.node, off = isDisabled(def);
      var target = node._main || node;
      if (def.type === "custom") { if (def.update) def.update(node, off); return; }
      if (target.tagName === "BUTTON") target.disabled = off;
      if (node._main) node.lastChild.disabled = !NB.loaded && !def.always;
      if (def.type === "toggle" || (def.pressed && def.type !== "select")) target.setAttribute("aria-pressed", String(!off && !!(def.pressed && def.pressed())));
      if (def.type === "select") {
        node.disabled = off;
        node.firstChild.textContent = off ? (def.offValue || "") : def.value();
        if (def.valueStyle) { var st = def.valueStyle(); node.firstChild.style.fontFamily = st.fontFamily || ""; }
      }
      if (def.bar) { var bar = target.querySelector(".nb-rb__bar"); if (bar) bar.style.background = def.bar(); }
      if (def.iconFor) { var name = def.iconFor(); if (target._icon !== name) { target._icon = name; target.replaceChild(icon(name), target.querySelector("svg")); } }
    });
  }
  ["selection", "history", "load", "meta", "panel", "edit"].forEach(function (ev) { NB.on(ev, refreshSoon); });

  /* ---------- collapsing the ribbon ---------- */
  function setCollapsed(on) {
    prefs.collapsed = !!on;
    savePrefs();
    ribbon.classList.toggle("is-collapsed", !!on);
    foldBtn.setAttribute("aria-expanded", String(!on));
    foldBtn.setAttribute("aria-label", on ? "Show the ribbon" : "Collapse the ribbon");
    foldBtn.setAttribute("data-tip", on ? "Show the ribbon" : "Collapse the ribbon");
    foldBtn.setAttribute("data-keys", keyText("Mod+F1"));
    closePopover();
    if (!on) requestAnimationFrame(fit);
  }
  foldBtn.addEventListener("mousedown", function (e) { e.preventDefault(); });
  foldBtn.addEventListener("click", function () { setCollapsed(!prefs.collapsed); });
  shortcut("Mod+F1", function () { setCollapsed(!prefs.collapsed); }, { always: true, anywhere: true });

  /* ---------- shared helpers for the tools ---------- */
  // the selected text, or "" (never across the whole note unless asked)
  function selectedText() {
    var r = NB.savedRange;
    return r && NB.inDoc(r.commonAncestorContainer) ? r.toString() : "";
  }
  function field(label, input, hint) {
    var id = input.id || ("nb-f-" + NB.uid());
    input.id = id;
    return el("div", { class: "nb-field" }, [el("label", { for: id, text: label }), input, hint ? el("p", { class: "nb-field__hint", text: hint }) : null]);
  }
  function button(label, run, cls) {
    var b = el("button", { type: "button", class: "btn" + (cls ? " " + cls : ""), text: label });
    b.addEventListener("click", run);
    return b;
  }
  // loads a script or stylesheet from a CDN once
  var loading = {};
  function loadAsset(url) {
    if (loading[url]) return loading[url];
    loading[url] = new Promise(function (resolve, reject) {
      var n = /\.css(\?|$)/.test(url) ? el("link", { rel: "stylesheet", href: url, crossorigin: "anonymous" }) : el("script", { src: url, crossorigin: "anonymous" });
      n.onload = function () { resolve(); };
      n.onerror = function () { delete loading[url]; reject(new Error("Couldn't load " + url.replace(/^https:\/\/([^/]+).*/, "$1") + ". Check your connection.")); };
      document.head.appendChild(n);
    });
    return loading[url];
  }

  NB.prefs = prefs;
  NB.savePrefs = savePrefs;
  NB.ui = {
    MAC: MAC, icon: icon, keyText: keyText, shortcut: shortcut,
    tab: tab, group: group, tool: tool, select: select, get active() { return active; },
    popover: popover, closePopover: closePopover, menuList: menuList, swatches: swatches, openToolMenu: openToolMenu,
    panel: panel, closePanel: closePanel, panelOpen: panelOpen, get panelBody() { return panelState && panelState.body; },
    refresh: refreshSoon, field: field, button: button, selectedText: selectedText, loadAsset: loadAsset, setCollapsed: setCollapsed
  };

  // draw once every tool script has registered
  function build() {
    renderTabs();
    renderTools();
    setCollapsed(!!prefs.collapsed);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
