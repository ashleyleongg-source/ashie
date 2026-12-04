# Komorebi ✻

A personal dashboard built in plain HTML, CSS and JavaScript. There is no build step and nothing to install.

## Opening it

Double-click `index.html`. It opens in any modern browser (Chrome, Safari, Firefox or Edge).

- Fonts (Cormorant Garamond and Lora) load from Google Fonts. When you're offline, the page falls back to Georgia.
- Tasks and notes are saved in your browser's `localStorage`. They belong to that one browser on that one computer. Clearing site data erases them.
- The **settings** link in the toolbar opens a small dialog listing where the puzzle links, the newspaper stories and the artwork live.

## Files

```
index.html               page structure
css/styles.css           all styling, including the responsive rules at the bottom
js/config.js             PUZZLE_DESTINATIONS: the four puzzle links
js/daily-edit-data.js    DAILY_EDIT_EDITION: the newspaper content
js/app.js                calendar, checklist, puzzles, newspaper and notes logic
assets/img/              watercolor illustrations, one PNG per piece of art
reference/               the original reference image (not used by the page)
```

## Changing the puzzle links

Open `js/config.js` and edit the URLs:

```js
window.PUZZLE_DESTINATIONS = {
  murdle:     { label: "Murdle",     url: "https://murdle.com/" },
  sudoku:     { label: "Sudoku",     url: "https://sudoku.com/" },
  strands:    { label: "Strands",    url: "https://www.nytimes.com/games/strands" },
  wordsearch: { label: "Wordsearch", url: "https://thewordsearch.com/" }
};
```

Every link opens in a new tab. If you leave a `url` empty, that tile is disabled.

## Updating The Daily Edit

Edit `window.DAILY_EDIT_EDITION` in `js/daily-edit-data.js`. Notes at the top of that file describe every field.

- `date`: `"YYYY-MM-DD"`, or `null` to show today's date.
- `label`: shown once in the date strip under the masthead (now "Sample explainers"). Set it to `""` to hide it once you use real stories.
- `stories`: one entry per column. Each entry has a `section`, a `headline`, a `summary` of about 25–40 words (always shown) and `body` paragraphs (shown when you press "Read the full story").
- `source`: set it to `{ name: "…", url: "https://…" }` to show a small source link. Leave it as `null` when there is no real source. The two sample stories have no source.

To connect a live source later, fill `window.DAILY_EDIT_EDITION` from that source and call `window.renderDailyEdit()`.

## Swapping the artwork

Each illustration is its own PNG in `assets/img/`. To replace one, save your new file under the same name. Apart from the background and the cat portrait, every image is a transparent PNG and shows exactly as it is, so a replacement should have a transparent background too.

### The dashboard background

`dashboard-background.png` (1448 × 1086) is the backdrop behind the whole window. It supplies the wisteria, the goldfish and wind chimes beside the wordmark, and the koi and starfish along the bottom. The `.scene` rules near the top of `css/styles.css` draw it in two slices of the same file:

- the top of the image sits behind the title bar, masthead and sidebar
- the bottom 118 pixels (koi, starfish, bubbles) stay pinned to the bottom edge, however tall the dashboard grows

To use a different background, replace that file. It works best at the same 4:3 shape, with the artwork around the edges and plain paper in the middle. If its paper is a different colour, update `--scene-paper` at the top of `css/styles.css` so the gap between the two slices blends in.

### Panel frames

The panel frames are drawn in CSS, not images: a 1px taupe outline with a faint inner rule, a 9px corner radius, an ivory body and a pale blush title strip. They're in the "Panel: fine stationery" block of `css/styles.css`. Change `--line`, `--line-soft`, `--panel-ivory` and `--radius` at the top of that file to adjust every panel at once.

### Toolbar and panel icons

Twelve painted icons were cut from `Toolbar and Panel Icons.png` as transparent PNGs. They're all decorative, so screen readers skip them and keyboard focus never lands on them.

| File | Where it appears |
|---|---|
| `icon-folder.png` | title bar (before "Komorebi"), toolbar, and beside each Study Notes folder |
| `icon-sparkle.png` | after "Komorebi" in the title bar and in the masthead wordmark |
| `icon-globe.png`, `icon-link.png`, `icon-search.png`, `icon-heart.png`, `icon-page.png` | toolbar, in that order (the folder sits between heart and page) |
| `icon-search.png` | also the Murdle tile, toned sepia over a cream clue card drawn in CSS |
| `icon-calendar.png` | Calendar heading |
| `icon-puzzle.png` | Puzzle Shortcuts heading |
| `icon-news.png` | The Daily Edit heading |
| `icon-book.png` | Study Notes heading |
| `icon-leaf.png` | not currently placed (the newspaper masthead now uses the finer `sprig-horizontal.png`) |

The display size of each is set in the "Painted icons" block of `css/styles.css`. The tiny window buttons, month arrows, add (+) and remove (×) controls still use simple line icons drawn in the page.

### Main panel illustrations (transparent)

These eight were cut from `Individual Illustrations.png` as transparent PNGs, so they show in their true colours with no blending.

| File | Where it appears |
|---|---|
| `puzzle-sudoku.png` | the Sudoku tile. The Murdle, Strands and Wordsearch tiles are drawn in HTML and CSS so their letters stay crisp; `puzzle-jigsaw.png`, `puzzle-nonogram.png` and `puzzle-crossword.png` are kept but not used |
| `book-stack.png` | Study Notes, beside the folders |
| `singapore-parliament.png` | The Daily Edit, Singapore Politics column (set in `daily-edit-data.js`) |
| `globe.png` | The Daily Edit, Global Politics column (set in `daily-edit-data.js`) |
| `seaweed-starfish.png` | not currently placed, ready to swap in |

To replace one, use a PNG with a transparent background. The page shows it exactly as it is.

### Watercolour accents

Sixteen motifs were cut from `Watercolour Accents 1.png` and `Watercolour Accents 2.png` as transparent PNGs. Files from the second sheet end in `-2` where both sheets have the same subject.

| Sheet | Files |
|---|---|
| Accents 1 | `accent-koi`, `accent-seahorse`, `accent-shrimp`, `accent-scallop`, `accent-coral`, `accent-seaweed`, `accent-bubbles`, `accent-wisteria` |
| Accents 2 | `accent-goldfish`, `accent-shrimp-2`, `accent-scallop-2`, `accent-starfish`, `accent-coral-2`, `accent-seaweed-2`, `accent-bubbles-2`, `accent-wisteria-2` |

Placement follows `Komorebi Dashboard 1.png` and uses mostly the second sheet, which was drawn to match the mockup. A few extra files were made from these:

- `bubble-blue-lg/md/sm.png` and `bubble-pearl-lg/md/sm.png`: the bubbles from `accent-bubbles` and `accent-bubbles-2`, split apart so each can be placed on its own
- `speck-gold.png`: the small gold sparkle from `accent-bubbles-2`
- `sprig-horizontal.png`: `accent-seaweed-2` turned on its side, for the newspaper masthead

| Where | Accents |
|---|---|
| Sidebar | `accent-wisteria-2` trailing down the inside left edge under the cat. In the bottom-left corner, level with the lower panels: two `accent-seaweed-2` stems, one rising along the left edge and one trailing right along the bottom, plus a faint bubble and three gold flecks |
| Calendar | `accent-goldfish` at the upper-left edge (its tail crosses the frame); three small bubbles below it; an upright `accent-seaweed-2` stem growing from the bottom border |
| Calendar checklist | `accent-coral-2` along its lower edge and `accent-starfish` at its bottom-right corner, in a strip kept clear below the add-task row |
| Puzzle Shortcuts | in the right margin: `accent-seaweed-2` bending down from the corner, two blue bubbles, two faint gold specks and `accent-shrimp-2` at the bottom right |
| The Daily Edit | two small `sprig-horizontal` sprigs beside the masthead (one mirrored) |
| Study Notes | `book-stack.png` low on the left, with a tall `accent-seaweed-2` stem rising behind it from the panel floor. In the lower-right corner: `accent-scallop-2` and a slightly higher, tilted `accent-starfish`, with a sprig rising up the frame behind them. Five single bubbles, plus three gold flecks curving from the books toward the shell |

The rest of the sheet files are in `assets/img/`, ready to swap in.

Each panel keeps its decorations in a `<div class="art">` layer: a positioned wrapper that sits behind the content and ignores the mouse, so nothing can block a click. Every image inside it has the `accent` class and its own position in `css/styles.css`. The Study Notes art is anchored to the bottom of the panel, so it moves down when a folder opens. I checked at 1448px and 1024px wide, with every folder and story open, that no accent overlaps any text or control. On phones the panel accents are hidden. The cat, the puzzle icons, a smaller book stack and the two newspaper illustrations stay.

### Cat portrait

`cat-portrait.png` (the framed cat in the sidebar) is the only artwork still cropped from the reference image. It is low resolution. For a sharper result, replace it with a square image at about twice the displayed size.

When an image file is missing, the page shows a dashed box with the path it expected, such as `missing: assets/img/globe.png`. That tells you exactly which file to add.

## Keyboard

- Press **Tab** to move through the controls. Focus is always outlined.
- In the calendar, the **arrow keys** move between days, **Page Up** and **Page Down** change the month, and **Home** and **End** jump to the start or end of the week.
- In the note editor, **Esc** cancels.
