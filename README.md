# Komorebi ✻

A personal dashboard built in plain HTML, CSS and JavaScript. There is no build step and nothing to install.

## Opening it

Double-click `index.html`. It opens in any modern browser (Chrome, Safari, Firefox or Edge).

- Fonts (Cormorant Garamond, Lora and, for the clock, Barlow Condensed) load from Google Fonts. When you're offline, the page falls back to Georgia and a narrow system sans-serif.
- Tasks and notes are saved in your browser (`localStorage`, and IndexedDB for Study Notes pages and their files). They belong to that one browser on that one computer. Clearing site data erases them.
- Where things live: the puzzle links are in `js/config.js`, the newspaper stories in `content/daily-edit/` and the artwork in `assets/img/`.

## Files

```
index.html               the dashboard
calendar.html            the full Calendar page (see below)
notes.html               Study Notes: units, sections and pages with a note editor (see below)
mystery.html             Komorebi Daily Case, the logic mystery (see below)
sudoku.html              Komorebi Sudoku, a new puzzle every day (see below)
wordsearch.html          Komorebi Wordsearch, Under the Sea (see below)
strands.html             Komorebi Strands, a new themed board every day (see below)
investment.html          Investment Learning, the landing page for the fifth sidebar tab
css/styles.css           the shared base (colours, type, buttons) and the Home dashboard, with its responsive rules at the bottom
css/mystery.css          styling for the Daily Case page
css/sudoku.css           styling for the Sudoku page
css/wordsearch.css       styling for the Wordsearch page
css/strands.css          styling for the Strands page
css/calendar.css         styling for the Calendar page
css/notes.css            styling for the Study Notes page
css/notes-tools.css      the Study Notes ribbon, its menus and side panel, and what its tools put in a note
css/fuse-button.css      the fuse button (Delete, then Undo while a fuse burns) used in the ⋯ menus
css/warm-tooltip.css     the warm tooltip labels on the selection bar
js/calendar/store.js     calendar data shared by the dashboard and the Calendar page: tasks, events, monthly notes
js/calendar/calendar.js  the Calendar page: month themes, grid, agenda, event form, notes card
js/config.js             PUZZLE_DESTINATIONS: the four puzzle links
js/notes/units.js        the list of Study Notes units, shared by Home and the Study Notes page
js/notes/fuse.js         the fuse button: a plain-JS port of React Bits' FuseButton
js/notes/columns.js      the draggable dividers between Sections, Pages and the note
js/notes/warm-tooltip.js the warm tooltip: a plain-JS port of React Bits' WarmTooltip
js/notes/selbar.js       the bar that floats over highlighted words
js/notes/export.js       Export as PDF: lays out a page, section or unit and opens the print dialog
js/notes/notes.js        the Study Notes page: sections, pages, the editor core (undo, saving, versions), search
js/notes/ribbon.js       the editor's ribbon: tabs, tools, tooltips, menus, shortcuts, the side panel
js/notes/home.js         the ribbon's Home tab (formatting, lists, tags, format painter)
js/notes/insert.js       the Insert tab, with the Table and Picture tabs
js/notes/ink.js          the Draw tab and the drawing layer over each page
js/notes/view.js         the View tab
js/notes/review.js       the Review tab
js/notes/study.js        the Study Tools tab
daily-edit/              The Daily Edit: singapore.html, global.html, archive.html (see below)
css/daily-edit.css       styling for The Daily Edit pages
content/daily-edit/      The Daily Edit editions: published/, drafts/, samples/, sources.json
js/daily-edit/model.js   The Daily Edit rules: Singapore dates, checks, archive filters
js/daily-edit/editions.js  the published editions and the sample (generated; don't edit by hand)
js/daily-edit/edition.js the Singapore and Global pages
js/daily-edit/archive.js the Edition Archive page
tools/daily-edit/edition.js  starts, checks, publishes and builds Daily Edit editions
.github/workflows/       the daily Daily Edit draft and its publishing check
js/app.js                Home: clock, calendar and agenda, to-do list, puzzles, newspaper preview and recent study units
js/mystery/              the Daily Case: settings, engine, case files and page logic
js/sudoku/puzzles.js     Sudoku settings, edition dates and the daily puzzle source
js/sudoku/app.js         the Sudoku page: board, keypad, notes, undo, saving
js/wordsearch/themes.js  Wordsearch settings, themes (word lists) and the bundled board
js/wordsearch/generator.js  builds and checks Wordsearch boards (no drawing)
js/wordsearch/app.js     the Wordsearch page: grid, selection, word bank, saving
js/strands/puzzle.js     Strands settings, Singapore dates and the board checks
js/strands/editions.js   the dated Strands editions (generated; don't edit by hand)
js/strands/app.js        the Strands page: board, paths, hint, saving
tools/strands-source.js  the Strands word lists, one entry per day
tools/build-strands.js   lays the word lists out on boards and writes editions.js
tools/check-strands.js   checks every Strands edition
tests/mystery-tests.html checks every Daily Case (open it in a browser)
tests/sudoku-tests.html  checks the Sudoku boards and edition dates
tests/wordsearch-tests.html checks the Wordsearch themes and 500 new boards
tests/strands-tests.html checks the Strands editions and the Singapore midnight
tests/daily-edit-tests.html checks the Daily Edit editions, archive filters and dates
tests/calendar-tests.html checks the calendar data: tasks, migration, events, notes and month grids
assets/img/              watercolor illustrations, one PNG per piece of art
assets/img/mystery/      the Daily Case artwork
assets/img/sudoku/       the Sudoku page border artwork
assets/img/wordsearch/   the Wordsearch page border artwork
assets/img/strands/     the Strands page border artwork and the Hint lantern
assets/img/daily-edit/   The Daily Edit decoration; photos/ holds the news photos
assets/img/calendar/     the Calendar's twelve month watercolours and four notes cards
assets/img/notes/        the Study Notes puppy on its meadow
assets/img/home/         the Home cover, heading swashes and icons, Snoopy, book stack and accents
```

## The Home page

`index.html` is laid out like a journal page, after the mockup `Dashboard 3.png`: a watercolour cover cut from `Layer 1-2.png`: wisteria at the upper left, and a koi pair beside four wind-chime lanterns hanging from a branch at the upper right. The heading **Home** in warm charcoal (`#514B49`), the sidebar and every panel are live elements above it. Then come three columns divided by fine taupe rules (`--rule`, `#9C7D66`), with a full-width row of koi, bubbles, gold flecks, a starfish and a shell under the last rule (Layer 2). The page colour is ivory (`--home-paper` and the site-wide `--ivory`, `#FAF8F3`, from `Colour palette 3`) with a faint grain. The painted art (cover, footer row, heading swashes and icons, the dog and the books) is drawn with `filter: saturate(1.25–1.35)` so its colours read vivid on the paler paper.

**Cover artwork.** The painting is cut into transparent pieces in `assets/img/home/`, keyed against its own paper and unmixed so they sit on the ivory page without a seam: `komorebi-layer-01-2-vines.png`, `-koi.png` and `-lanterns.png`. They sit in `.cover-art` behind the heading, with `pointer-events: none`, and their sizes follow the cover's height (`--cover-h`):
- The vines run across the top to about 3/5 of the width (`--vines-w`) as one garland, `vines.png` (2150 × 338). It was composed from the wisteria: the main bough at the top left, then cut stretches of branch, single flower clusters and mirrored copies at different sizes, in a back and a front layer, so it looks full and no two neighbours repeat. Past the main bough, the faint feathered edges where pieces meet are firmed up, so the joins read as paint rather than haze. Its height (`--vine-h`) is the smaller of two sizes: the main bough's lowest vine 16px above the clock, and every vine past the sidebar 12px above the first rule. Up to 1100px wide, where the first rule runs the full width, every vine stops 12px above it. The vines end on a painted wisteria tail (`.cover-art__cap`, `wisteria-run.png`) rather than a fade: the garland gives way under the tail's flowers, and the tail's own leafy start fades in over the garland.
- The koi pair swims midway between the vines' end and the lanterns, its tails 12px or more above the first rule. Around it (`.cover-art__pond`) are six more pearl and blue bubbles and twelve coloured specks, placed in percentages of the koi's box so they scale with it.
- Four lanterns hang from the branch at the upper right, each cord meeting it, with the ribbons 12px above the first rule. On wider windows the branch reaches on toward the koi (`lanterns-branch.png`: a smaller copy of the branch with the cords erased, joined under the original's leafy tip); up to 820px wide a `<picture>` source switches back to the short branch (`lanterns.png`). They fill the cover's height, which is 20% of the window on desktop (18% on windows 740px tall or less), 124px on tablets and 92px on phones.
- `--vines-w` is 60%, or less when the koi and lanterns need the room (tablets and phones). On phones the vines end at about a third of the width.

On desktop the page fills one window, and its landmarks follow the mockup as shares of the window: the left and right rules at about 16% and 74% of the width, the rule under **Home** at 17% down, The Daily Edit's top rule just under the month's six weeks (about 49% down at 1366 × 768; row 1 is `6 × --day-h + 92px`, so the photos take the room below), Study Notes' heading at about 60% and the bottom rule just above the illustrated strip. It grows and scrolls only when content needs the room, such as an open sidebar group. Add `?art=off` to the address to hide the decorative images while checking the layout (a development aid; nothing is saved).

| Column | Holds |
|---|---|
| Left, 16% | the flip clock, then the branched section menu |
| Centre, 59% | **Calendar** (about two thirds) beside **Puzzle Shortcuts**, then **The Daily Edit** across the full width |
| Right, 25% | **To-do List**, Snoopy in the cherry blossoms (`assets/img/home/snoopy-blossoms.png`), and **Study Notes** |

**Panel rules** (after `Layer 3.png`). The grid is CSS Grid (`.home-grid`, then `.home-main` for the centre), and every rule is a 1px border on a real element, so it grows and wraps with the content:
- The top rule starts at the centre column's left edge and runs across the right rail. Full-height rules divide the centre from the sidebar and from the rail.
- Calendar takes two thirds of the centre's top row and Puzzle Shortcuts the rest. The rule between them runs from the top rule to the rule beneath both.
- The Daily Edit spans the whole centre. The rule between the Singapore and Global previews starts under the masthead and runs down to the bottom rule.
- The bottom rule sits directly above the Layer 2 strip, which has its own row. Like the top rule it starts at the centre column (`.home-grid::after`), so there is no rule under the sidebar's foot. The footer koi rises about 11px into that gutter, beside three plants rooted at the page's foot (`accent-seaweed.png`, the olive sprig `home/accent-sprig.png` and `accent-seaweed-2.png`). The plants always stay in view: on desktop the sidebar keeps 80px of open paper under its links. Closed, the dashboard fits one screen; when an open group needs more room, the page grows and scrolls instead, and the links stay above the leaves. The Daily Edit keeps its one-screen height (`max-height` from the window less the cover, row 1 and the footer row), so its photos don't grow when the page does; the extra room is plain paper below it. Below 1100px the rule starts 190px in (165px on phones), just past the koi, and the plants are smaller, and from 821px to 1100px wide the stories leave 26px at their foot so the photo credits stay clear of it.
- Each section carries its own padding, so these rules meet without gaps. They use the main taupe (`--rule`, `#9C7D66`). Calendar cells and its outer border, task and to-do rows, the clock's rule and the sidebar rows use the lighter taupes (`--rule-mid`, `--rule-soft`), so the panel rules stand out.
- Narrower windows: below 1100px the sidebar becomes a band across the top, closed by a full rule. From 821px to 1100px the Calendar's agenda sits under the month instead of beside it, so the month keeps its full width and its header fits. Below 820px the sections stack, and each one starts under a full rule. On phones the Singapore and Global previews are split by a rule too. Opening the sidebar groups only moves things down; the column widths never change.

**Section links** (`<nav class="side-nav" aria-label="Sections">`, left column): a branched menu. Two entries are groups that open and close on their own (buttons with `aria-expanded`); the rest are plain links.

| Entry | Goes to |
|---|---|
| Calendar | `calendar.html`, the same page as the dashboard's painted Calendar heading |
| Mini Games (group) | Sudoku `sudoku.html`, Murdle `mystery.html`, Strands `strands.html`, Wordsearch `wordsearch.html`. Hrefs come from `PUZZLE_DESTINATIONS` in `js/config.js` |
| The Daily Edit (group) | Singapore News & Politics and Global News & Politics: the latest edition pages, set by `js/app.js` |
| Study Notes | `notes.html` |
| Investment Learning | `investment.html` |

Connections has no page yet, so it isn't listed; add an `<li>` under Mini Games once it exists. `js/side-nav.js` draws the sage stems (`#90966f`) with rounded elbows into each open group; children sit 26px past the stem (`--child-indent: 46px`). The link matching the page's URL gets `aria-current="page"`, a coral (`#bd7465`) branch and end dot, and its group opens; on Home nothing is highlighted and both groups start closed. It re-checks on `pageshow`, so Back/Forward and refresh keep the right state. Pages that add this sidebar later get the highlight for free; `KomorebiSideNav.markCurrent(path)` and `KomorebiSideNav.open(name, open)` are exposed for testing. Closed groups are `inert`, so their links are out of the tab order, and reduced motion turns off the fold and trace animations. On a laptop the nav scrolls inside the rail if both groups are open on a short screen, so the clock and columns never stretch. Icons: `nav-calendar.png`, `nav-games.png`, `nav-daily.png`, `nav-notes.png`, `nav-investment.svg`, each with an empty `alt`. Below 1100px the clock and links become a band across the top, one link per row, each at least 44px tall.

**Clock.** Two shallow pink flip tiles, 5px apart, show the hour (12-hour) and minutes in Barlow Condensed Bold, `#514B49`, with AM/PM and the weekday beneath. It uses the browser's local time, the same as the Calendar (the site has no time-zone setting; only The Daily Edit and the daily puzzles follow Singapore time). It changes at each minute boundary and catches up as soon as the tab becomes visible again. Screen readers get one sentence, such as "The time is 9:54 PM, Sunday."

**Section headings** (Layer 4). Calendar, Puzzle Shortcuts, The Daily Edit, To-do List and Study Notes share one style: a 22px icon, an 8px gap and the title in the dark italic serif (`--serif-display`, `--charcoal`), on a pale blush swash. The swash reaches just past the icon and the text, at just over half strength; the rule under each heading is the header's own border, separate from it. Icons are `komorebi-layer-04-icon-calendar.png`, `-puzzle.png`, `-newspaper.png` (The Daily Edit), `-checklist.png` (To-do List) and `-books.png` (Study Notes). Swashes are `komorebi-layer-04-swash-1.png` (Calendar, To-do List), `-swash-2.png` (The Daily Edit) and `-swash-3.png` (Puzzle Shortcuts, Study Notes), chosen with the `wash--1/2/3` class. The sidebar and its sub-rows stay on plain ivory, and the Home title has no swash.

**Calendar.** Laid out after Layer 6: the month on plain paper ("December 2026" between its arrows, weeks starting on Monday, no box or cell lines, today in a filled pink circle and a picked day in a rose ring), always six rows so the section never changes height, and beside it, past a fine rule, the agenda for the selected day. A small **today** link appears only once you move away from today. The agenda's title is "Today" (or the weekday you picked) on a short painted brush line, with the date beside it. It lists that day's events (time and title; edit them on the Calendar page) and its tasks as coral dots: the dot is the checkbox and turns hollow once done, and a task's × shows on hover (always on touch screens). These are the Calendar's dated tasks, shared with `calendar.html`. There is no separate Open Calendar link: the painted **Calendar** heading itself (icon, swash and title) opens `calendar.html`, carrying the month and the day you picked; an arrow fades in on hover. The agenda is a header, a task list that scrolls on its own, and the add-task form, so every task stays reachable and the form is never covered.

**Puzzle Shortcuts.** Murdle, Sudoku, Strands and Wordsearch in a tight 2 × 2 grid of finely outlined tiles, just under the heading, with their links in `js/config.js`.

**The Daily Edit.** One short preview each for Singapore News & Politics and Global News & Politics: the latest published lead on or before today in Singapore, from `js/daily-edit/editions.js`, with its section and date on one line, a short, complete preview (whole sentences of the lead's `previewSummary` if it has one, otherwise its standfirst, up to about 30 words) ending in a link, and links that open that dated edition inside Komorebi (`daily-edit/<section>.html?date=YYYY-MM-DD`; the sample edition uses `?sample=1`). A lead's photo shows only once it is approved (`review.photo: true`), with its credit and licence beneath. Each photo spans 92% of its article column, centred. On desktop its height is whatever is left at the foot of the centre column, up to 2.4:1, so short windows get a shallower crop rather than a narrower photo: about 342 × 122 at 1366 × 768 and 318 × 87 at 1280 × 720. On phones the photos are 2:1. A photo may set `"focus"` (an object-position such as `"50% 35%"`) to keep its subject in the crop, or `"fit": "contain"` to keep its original framing. The two credits take the same height so the photos line up. Without an approved photo, or if the file fails to load, the photo and its credit are left out and the text and link stay.

**To-do List.** Undated tasks: type in the top row and press Enter or +, then tick or remove them. They are saved under `komorebi.todo.v1` as `[{ "id", "text", "done" }]`, separate from the Calendar's dated tasks, so neither list changes the other. Only real tasks get rows; the rest of the space has plain ruled lines. The list keeps three rows (faint rules where there are no tasks), grows to four and then scrolls inside itself with the entry row always visible. Its lines are 4px closer than the agenda's (`--todo-h`, about 21px at 1366 × 768), and a filled row is the same height as a ruled one. Snoopy is centred between the list and Study Notes, with equal paper above and below it (auto margins), at 180px visible width on desktop (at most 70% of the rail; the image is the drawing's own bounds) and 190px on phones.

**Study Notes.** The four units opened most recently on the Study Notes page, newest first; units you haven't opened follow in their usual order. Each folder (and the painted **Study Notes** heading) goes straight to the notebook, a folder to its own unit (`notes.html?unit=math`). The count beside a folder is its number of pages. Units are added and removed on the Study Notes page, not here. The list is read from `komorebi.folders.v1` (see Komorebi Study Notes below). The shell-topped book stack (`assets/img/home/books-shell.png`, 445 × 338, trimmed to the drawing, so its width is its visible width) anchors the lower right of Study Notes at 150px, beside folder rows about 29px tall. A short script in `js/app.js` (`fitBooks`) stops each folder row beside it where the art's outline begins, so the names keep an uninterrupted column; if a name would be cut short it tries the books at 140px and 130px, and failing that moves them below the list at 140px. Below 1100px wide the books wait below the list. The area under the sidebar links has no art of its own.

All artwork is decoration: it sits in layers that ignore the mouse (`pointer-events: none`) and screen readers skip it.

## After changing CSS or JS

Every stylesheet and script link ends in a version, such as `css/styles.css?v=20261215b`. Browsers keep old copies of these files, so after you change one, update the version in `index.html`, `calendar.html`, `notes.html`, `mystery.html`, `investment.html`, `sudoku.html`, `wordsearch.html`, `strands.html` and the three pages in `daily-edit/` (any new value works, such as today's date). Otherwise visitors may still see the old styling.

## Fitting one screen on a laptop

On desktop windows up to 1000px tall, the dashboard, the Daily Case and Investment Learning fit the window without scrolling. Most laptop browsers leave 650–800px of height once the toolbar is counted. I checked each page at 1366 × 768 and 1280 × 720 in the browser's own viewport, at 100% zoom.

- The rules are near the end of `css/styles.css` and `css/mystery.css`, under "Fit one screen". On the Daily Case they use `max-height: 1000px`, size things from `100dvh` and apply from 1160px wide.
- **Dashboard:** these rules apply from 1101px wide at any height. The cover (about 108px at 768 tall, 101px at 720), the calendar's week rows and the to-do rows are sized from the window height, and at 800px tall or less the bottom strip, the puzzle tiles and a few gaps get a little tighter (text keeps its size). The Daily Edit's two photos take whatever room is left at the foot of the centre column, side by side on one row. The agenda never makes the calendar taller: its list scrolls within the month's height. A six-week month still fits at both sizes.
- **Daily Case:** the header collapses to three short lines, and the corner artwork is sized against the window (wisteria and lantern about 34% across, blossom 28%, koi pond 24%, with the accusation starting just past the pond). The grid's squares are sized from the window height, and the case file and clues share one column the height of the grid, which scrolls on its own if a case needs more room. A hint or the accusation's answer makes the squares a little smaller, so the grid and the accusation stay in view.
- **When things don't fit:** nothing is cut off. An open note, a full story, a narrow window or browser zoom just makes the page taller, and it scrolls as usual. Taller windows and phones keep their earlier layouts.

Earlier versions of the dashboard used six images made from `dashboard-background.png` for the cover and bottom strip (Home now uses `assets/img/home/`, below):

| File | What it is |
|---|---|
| `masthead-band.jpg` | the top of the background with the koi and wind chimes painted out (paper texture from lower in the same image) |
| `masthead-koi.png` | the two koi and their bubbles, cut out |
| `masthead-chimes.png` | the six wind chimes, cut out |
| `border-koi.png` | the coral koi from the bottom border, cut out (its tail lifts over the window frame) |
| `border-starfish.png` | the honey starfish from the bottom border, cut out |
| `border-trail.png` | the bottom border's bubbles and gold flecks, moved closer together so they fit the shorter strip |

These are kept but not placed.

## Changing the puzzle links

Open `js/config.js` and edit the URLs:

```js
window.PUZZLE_DESTINATIONS = {
  murdle:     { label: "Murdle",     url: "mystery.html", newTab: false },
  sudoku:     { label: "Sudoku",     url: "sudoku.html", newTab: false },
  strands:    { label: "Strands",    url: "strands.html", newTab: false },
  wordsearch: { label: "Wordsearch", url: "wordsearch.html", newTab: false }
};
```

Links open in a new tab, except those with `newTab: false`. The Murdle tile opens Komorebi Daily Case, the Sudoku tile opens Komorebi Sudoku, the Strands tile opens Komorebi Strands and the Wordsearch tile opens Komorebi Wordsearch, all in the same tab. The Murdle page links to the official Murdle site. If you leave a `url` empty, that tile is disabled.

## Komorebi Sudoku

`sudoku.html` is a daily Sudoku. Open it from the Sudoku tile on the dashboard, or directly. "← Dashboard" goes back. All links are relative, so the page works at `/ashie/` on GitHub Pages and from a local folder.

**Playing.** Click or tap a square, then type 1–9 or use the Numbers keypad. Arrow keys move around the board, which is a single Tab stop. Backspace, Delete or Erase clears a square. The pencil (or N) switches Notes on: digits then go in as small candidates, and a final number clears them. Undo (or Ctrl/⌘+Z) steps back through every change, including notes a number cleared. Check puzzle says whether any filled number is wrong, without showing which. When the last square is filled, the page checks it automatically.

**A new puzzle every day.** The edition changes at midnight in Singapore (`timeZone: "Asia/Singapore"` in `SUDOKU_CONFIG`, at the top of `js/sudoku/puzzles.js`), whatever time zone the player is in. The date comes from `Intl.DateTimeFormat` with that time zone. If midnight passes while the page is open, the page shows "New daily puzzle available" with a button to open it, and keeps the current board until the player switches. An untouched board moves on by itself. The page checks when the window regains focus, when the tab becomes visible, and at midnight.

Earlier days are at `sudoku.html?date=YYYY-MM-DD` (the "Previous day" link), from `firstEdition` up to today.

**Where the puzzles come from** (`js/sudoku/puzzles.js`), in this order:

1. `PINNED`: boards fixed by date, as 81 digits with `0` for blanks.
2. The generator for that date in `GENERATORS`. It is seeded from the date alone (never `Math.random`), so every browser builds the same board. To change the generator, add a new version with a `from` date in the future, and leave the old one alone, so published boards stay the same.
3. `FALLBACKS`: two checked boards, used only if a generated board fails its checks. The page then shows a "Reused board" label.

Every board is checked before it's shown: 81 cells, no repeated digit, exactly one solution, and solvable with naked and hidden singles alone. That last check is what makes it Easy, which is the only difficulty for now. `tests/sudoku-tests.html` runs these checks on two years of dates and tests the midnight change.

**Saving.** Progress is saved in this browser under `komorebi.sudoku.v1`, one record per puzzle (for example `v1:2026-12-06`): the numbers, notes, whether it's solved, and the undo history. A new day starts with a fresh board, and earlier days keep their progress.

**Artwork.** The border is six transparent pieces in `assets/img/sudoku/`, cut from the Sudoku mockup with the board, keypad and lettering areas erased: `wisteria-chime.png`, `wisteria-top.png`, `blossom-right.png`, `morning-glory.png`, `petals-base.png` and `shell-starfish.png`. `cat-branch.png` is the cat on its blossom branch in the title bar. The pieces sit in a decorative layer behind the page and share one scale (`--u` in `css/sudoku.css`), set from the window height on desktop and fixed on phones. At 1366 × 768 and 1280 × 720 the whole page fits without scrolling. On phones, the keypad and tools move under the board and the page scrolls.

## Komorebi Wordsearch

`wordsearch.html` is a word search on a 14 × 14 grid. Open it from the Wordsearch tile on the dashboard, or directly. "← Dashboard" goes back. All links are relative, so it works at `/ashie/` on GitHub Pages and from a local folder.

**Playing.** Words run horizontally, vertically or diagonally, forwards or backwards. To mark one:

- **Drag** from its first or last letter to the other end. The line snaps to the nearest straight or 45° direction and shows in pale blush with a rose edge until you let go.
- **Tap** one end, then the other. Tap the first letter again, press Esc or use "Cancel selection" to start over. With a mouse, the line follows the pointer after the first click.
- **Keyboard:** the grid is one Tab stop. The arrow keys move (Home and End go to the start or end of a row, Page Up and Page Down to the top or bottom). Press Enter or Space on the first letter, move to the last and press Enter or Space again. Esc cancels. Screen readers hear each letter with its row and column.

A found word gets a watercolour wash behind its letters and is struck through in the Word Bank, and the counter goes up. Washes can cross, and the letters stay on top. A wrong line or a word already found clears the selection, and a short message says why. At 20 / 20 the counter becomes "All 20 found", and the finished grid stays on screen.

**New puzzle** builds a different board from the same theme. If you've found some words and haven't finished, it asks first. Once a board is finished, it builds the next one straight away.

**Saving.** The board and the words found are saved in this browser under `komorebi.wordsearch.v1`, separate from Sudoku and the Daily Case. Reloading picks up the same board, with the highlights redrawn from the saved paths.

**Themes and word lists** live in `js/wordsearch/themes.js`. Each theme has a title, a board size and a word list. Words are matched as the letters A–Z, so case and spaces don't matter, and the Word Bank lists them alphabetically. Before building, the page checks that the words are unique, have at least 3 letters, fit the board and don't sit inside one another (CLAM inside CLAMSHELL could never have a single path). To add a theme, add an entry and set `theme` to its key. The bank shows the words in two columns, so 20 words make two columns of ten.

**How boards are built** (`js/wordsearch/generator.js`, which only builds and checks; `app.js` draws):

1. The longest words go first. For each word it lists every straight path that fits, in all eight directions, where any letters already on the board agree. It picks from the direction used least so far, at random, and sometimes prefers a path that crosses another word.
2. If a word has nowhere to go, it starts the board again, up to 80 times.
3. The empty squares are filled with random letters. It then scans the whole board in all eight directions. If a word turns up a second time by chance, it changes the stray letters causing it. A word and its reverse on the same squares count as one.
4. The finished puzzle is saved as data: an ID (theme and seed, such as `under-the-sea:k3x9q1`), the theme, the grid, and each word's path as `[first row, first column, last row, last column]`, counting from 0. It is checked again before it's used: each path spells its word, and each word appears exactly once.

The same theme and seed always build the same board. If no board can be built, the page uses the finished board bundled in `themes.js` (`WORDSEARCH_FALLBACKS`), which is checked the same way. `tests/wordsearch-tests.html` checks the themes, the bundled board and 500 new boards. Each board takes a few milliseconds.

**Artwork.** The border is seven transparent pieces in `assets/img/wordsearch/`, cut from the Wordsearch mockup with its grid and lettering erased: `top.png` (wisteria along the top), `left.png` (hanging wisteria and the jellyfish), `coral.png`, `trail.png` (foliage along the bottom), `koi.png`, `grass.png` and `shore.png` (the starfish and pearl shell among sea grass). The cat in the title bar reuses `assets/img/sudoku/cat-branch.png`. The pieces share one scale (`--u` in `css/wordsearch.css`), as on the Sudoku page, and sit behind the page with `pointer-events: none`. The grid is sized from the window's height and width. At 1366 × 768 and 1280 × 720 the whole frame fits without scrolling, with the grid at about 500px and 456px. On phones, the Word Bank moves under the grid in two columns, the artwork is about a third of its size, and the page scrolls.

## Komorebi Strands

`strands.html` is a themed word puzzle on a 6 × 8 board, with a new edition every day. Open it from the Strands tile on the dashboard, or directly. "← Dashboard" goes back. All links are relative, so it works at `/ashie/` on GitHub Pages and from a local folder. The puzzles are original.

**Playing.** Every letter belongs to exactly one word, and the words fill the whole board. Connect neighbouring letters (up, down, sideways or diagonally) to spell a theme word:

- **Drag** across the letters, then let go to submit. Drag back onto the previous letter to undo it.
- **Tap** letters one by one, then press **Submit**. Tap the previous letter (or the last one) to take it back. Tapping a letter that isn't next to the last one starts a new word. **Clear** empties the selection.
- **Keyboard:** the board is one Tab stop. The arrow keys move, Space adds a letter (or takes back the previous one), Enter submits and Esc clears.

A path can't use a letter twice, and found letters can't be used again. The letters you've picked show under the progress as text. A found word turns sage. The **featured word** sums up the theme and runs from one edge of the board to the opposite edge; it turns honey gold and is marked "featured" in the list. A word that isn't in the puzzle, a word already found, or a word shorter than 4 letters leaves the count unchanged, and a short message says why. Messages are read out to screen readers. When every word is found, the board stays on screen with a short "Solved" note.

**Hint** outlines the letters of one unfound word with dots, so you still have to trace it. The outline stays, even after a reload, until you find that word.

**Saving.** Progress is saved in this browser under `komorebi.strands.v1`, separate from the other games, with one record per edition: the words found, the hint and whether it's finished. Reloading redraws the paths.

**Dates.** Each edition belongs to a day in Singapore (`Asia/Singapore`, via `Intl`), whatever the computer's time zone. A new edition starts at midnight Singapore time. If midnight passes while you're playing, a note offers "Open today's puzzle" and your board stays as it is. If no edition is scheduled for today, the page says so and shows the latest earlier one, with its real date. `strands.html?date=2026-12-05` opens an earlier edition.

**Editions** live in `js/strands/editions.js`, which is generated. Each has an `id` (`strands-` and the date), the `date`, the `title`, the `clue`, the 8 rows of letters (`grid`) and its `paths`: each word, its squares in order as `[row, column]` counting from 0, and `featured: true` on exactly one. The pack runs from 2026-12-05 to **2027-01-04**.

**Adding editions** (do this before the pack runs out):

1. Add entries to `tools/strands-source.js`, one per day, continuing from the last date. Each has a `title`, a `clue`, the `featured` word and the theme `words`. The letters must add up to exactly 48. The featured word needs at least 6 letters (it can then run left to right) or 8 (top to bottom).
2. Build the boards from the project folder (this takes a few minutes):
   ```
   osascript -l JavaScript tools/build-strands.js > js/strands/editions.js
   ```
   (Or `node tools/build-strands.js > js/strands/editions.js`.) Each day's board is laid out from a fixed seed, so rebuilding gives the same boards. If a day can't be laid out, the build stops and names it: change a word or add `salt: "2"` to that entry to try another layout.
3. Check the pack:
   ```
   osascript -l JavaScript tools/check-strands.js
   ```
   It checks the size of each grid, unique dates in order, squares on the board, neighbouring steps, that each path spells its word, exactly one featured path touching two opposite edges, all 48 squares used once with no overlap, and no crossing diagonals. It warns when fewer than 7 days are left. The last line is "OK". `tests/strands-tests.html` runs the same checks in a browser, plus the Singapore midnight.

**Alternate routes.** A word with repeated letters can sometimes be traced over its own squares in a different order. Those orders are listed in the path's `alt` and accepted. The checker also searches each grid for every route that spells a word over any other squares, and fails if it finds one, so no word can be found in a way that would block another. Review any edition you hand-edit by running the checker.

**Artwork.** The border is six transparent pieces in `assets/img/strands/`, cut from the Strands mockup: `top.png` (wisteria along the top), `left.png` (hanging wisteria), `blossom.png` (the branch at the upper right), `bridge.png` (the bridge and stone lantern), `pond.png` (the koi pond along the bottom) and `iris.png` (irises and reeds). `lantern.png` is the Hint button's lantern. The cat in the title bar reuses `assets/img/sudoku/cat-branch.png`. The pieces share one scale (`--u` in `css/strands.css`), sit behind the page with `pointer-events: none` and stay clear of the board and controls. The board is sized from the window. At 1366 × 768 and 1280 × 720 everything fits without scrolling. On phones, the clue moves above the board, the progress and Hint go below it, all six columns stay, and the page scrolls.

## Komorebi Study Notes

`notes.html` is a notebook in three levels, laid out from the Study Notes mockup. **← Home** and the italic *Study Notes* title sit on the left of the header, **Search notes** on the right. Beneath them the editor's ribbon runs across the whole page, and under it one row lists the **Units** (Math, CS / Programming, Finance, 日本語, Reading Notes, Resources); the open unit is bold with a muted sage underline. Two narrow sidebars follow: **Sections** for the open unit (the open section on pale sage) and **Pages** for the open section (the open page on pale blush). The editor takes the rest of the width: the page title, then the note.

**Getting around.** Choosing a unit opens the section and page you last had open there. Drag the vertical divider after Sections or after Pages to resize those columns; the note takes the rest and never gets narrower than 340px. A focused divider also moves with the arrow keys (Shift for bigger steps), and double-clicking it (or Home) puts it back. The widths are kept in `komorebi.notes.cols.v1`; on phones the columns fold away as before. Numbered lists leave room for two- and three-digit numbers, so "10." isn't cut off at the divider. **+** beside Sections or Pages adds one; the + in the Units row adds a unit. Each section and page has a **⋯** menu with Rename and Delete; double-clicking a section renames it too, and a page is renamed through its title. The open unit has a **⋯** beside its name with the same Rename and Delete (double-clicking a unit renames it too). Delete is a fuse button (ported from React Bits' FuseButton): pressing it turns it into **Undo** while an amber fuse burns round the pill for 4 seconds, the row is struck through, and a line says what goes with it (for a unit, how many sections and pages). Undo or Esc keeps everything; when the fuse burns out it is deleted, with its pictures, attachments, drawings and saved versions. The menu stays open while the fuse burns, and leaving the button and resting the mouse back on it pauses the fuse. Deleting a unit works even when it has sections and pages. The last remaining unit can't be deleted. An empty unit also shows **New section** and **Remove this unit** (which opens the same menu); an empty section shows **New page**. `notes.html?unit=cs` opens a unit directly (Home's folders use this).

**The ribbon.** A compact band across the top of the page, between the header and the Units row, in the style of OneNote: a row of tabs (about 30px) and a row of tools for the open tab (about 44px). Tools are small line icons; hover or focus one for its name and keyboard shortcut. Related tools are split by thin dividers, a ▾ beside a tool opens its choices, and when the editor is too narrow the least-used tools move into the **⋯** (More) menu at the end of the row. The ˄ at the right of the tab row collapses the ribbon to its tabs (⌘/Ctrl + F1); clicking a tab opens it again. The autosave status (**Saving…**, **Saved**) sits beside it. The ribbon stays put while the note scrolls. Buttons reflect the text under the caret (bold lights up in bold text, the font menu shows its font), and choosing from a menu keeps the selection. Shortcuts use ⌘ on a Mac and Ctrl elsewhere; the open tab and the ribbon's state are remembered.

- **Highlighting words** brings up a small bar over them: font, size (− and +, or pick one), bold, italic, underline, highlight, bullets, numbering and a link. Hover a button for its name and shortcut; once one label is open the next appears at once and slides over (on a touch screen, press and hold a button). Typing or Esc puts the bar away; on a phone it sits below the words.
- **Home**: undo and redo (⌘Z, ⇧⌘Z or ⌘Y); paste (▾ for plain text), cut and copy; font (All Fonts: Arial, Arial Black, Calibri, Calibri Light, Comic Sans MS, Courier New, Georgia, Rockwell, Tahoma, Times, Times New Roman, Trebuchet MS and Verdana; and the notebook's own Lora, Garamond, Helvetica and Mono; a font that isn't on your computer shows in the nearest one that is) and size (type a size, or ⇧⌘. and ⇧⌘, to step it); bold, italic, underline, strikethrough (⇧⌘X), superscript (⇧⌘=) and subscript (⌘=); font colour and highlight (⌥⌘H), each with a palette and a custom colour; styles (Normal, Heading 1–3, Quote; ⌥⌘0–3); bullets (⇧⌘8) and numbering (⇧⌘7) with list styles, and checklists (⇧⌘9; click a box, or ⌘Enter, to tick it). Lists also start themselves: at the start of a line, `- ` or `* ` begins bullets, `1. ` or `1) ` numbering (any number starts the list there; `a. `, `A. `, `i. ` and `I. ` give letters or Roman numerals) and `[] ` a checklist; ⌘Z straight after turns it back into the characters you typed. While the cursor is in a list a **List** tab appears, for switching between bullets, numbering and checklist, the bullet or number style, the list level (Tab and ⇧Tab), moving an item up or down (⌥⇧↑ and ⌥⇧↓), sorting A–Z or Z–A, restarting the numbering, continuing it from the list above or starting at any number, ticking or unticking every item, and turning items back into paragraphs; alignment (⇧⌘L/E/R/J); indent and outdent (⌘] and ⌘[); line spacing; paragraph spacing (space before and after a paragraph: none, 6, 12, 18 or 24 pt); clear formatting (⌘\\); the format painter (⇧⌘C; double-click to keep it on); and tags (To Do, Important, Question, Remember for later, Definition, Idea). A To Do tag is a box you can tick.
- **Insert**: tables (pick a size; Tab and ⇧Tab move between cells), which bring a **Table** tab for adding and deleting rows and columns, a header row and cell shading; pictures from a file or the clipboard (pasting or dropping one works too), which bring a **Picture** tab for size (presets, or type a width as a percentage of the page), alignment, text wrap, cropping, moving up or down, alt text, annotating and removing; click a picture and drag any of its four corner handles to resize it (it keeps its proportions, and the width shows while you drag); drag a picture itself to move it between paragraphs (a rose line shows where it will land; on a touch screen tap it first, then drag); **Crop** puts a frame on the picture: drag its edges or corners (or the frame itself), then **Crop** or Enter keeps what's inside as a new picture, **Cancel** or Esc leaves it, and Undo brings the whole picture back; file attachments; PDFs with a preview in the page; audio and video files, or a voice recording; links to a web address or to another page in the notebook (⌘K; double-click or double-tap a link, or ⌘-click it, to open it: web links in a new tab); equations in LaTeX, shown with KaTeX (⌥=; double-click one to edit it); symbols; code blocks with syntax highlighting (Enter and Tab work inside; ⌘Enter leaves the block); text boxes; callouts (Info, Tip, Warning, Important); dividers; shapes and diagrams; a blank drawing canvas; and the date or time (⌥⇧D, ⌥⇧T, ⌥⇧F).
- **Draw**: type (back to the cursor; Esc), select and lasso (drag to move what you pick; Delete removes it; double-click a label to change it), three pens and a highlighter (▾ sets each one's colour and thickness), the eraser (or clear the page's drawings), lines, arrows, rectangles, ellipses and text labels, a ruler (drag it, turn it with its knob or the scroll wheel; strokes that start near its edge follow it), and whether touch draws or scrolls. Ink works with a mouse, a finger or a stylus, with pressure where the stylus has it, and ignores touches for a few seconds after a stylus is used, so a resting palm doesn't draw. Drawings sit on the page, over its text, pictures and PDFs.
- **Export as PDF** (View tab, or ⌘P): this page, this section or the whole unit, laid out cleanly with each page starting on a new sheet (drawings, pictures and equations included). The print dialog opens: choose **Save as PDF** as the destination, then pick the folder; the file is named after the page, section or unit.
- **View**: full screen and focus mode (only the ribbon and page; Esc leaves it), show or hide the Sections and Pages sidebars, the page's colour and paper (blank, lined, narrow lines, squared, dotted), zoom (⌥⌘− and ⌥⌘=, ⌥⌘0 for 100%) and fit to width, back and forward through the pages you've opened (⌥⌘[ and ⌥⌘]) and a list of recent pages, and dark mode.
- **Review**: spelling and grammar (sent to LanguageTool when you ask; click a suggestion to apply it), the browser's own spell-check underline, find (⌘F) and replace (⌥⌘F), a dictionary and thesaurus for the selected word (⇧F7), translation of the selection or page, read aloud (the browser's voices, with the spoken word highlighted), comments on selected text (⌥⌘M; edit, resolve or delete them in the Comments panel) and version history (preview or restore an earlier copy of the page).
- **Study Tools**: summarise the selection or page; explain a selected term (from your notes first, then Wikipedia); generate flashcards, multiple-choice questions, short-answer questions, revision notes (as a new page), a comparison table and a mind map; extract key definitions and learning objectives; and active recall, which blurs key terms or whole lines until you click them. These work in the browser from what is on the page (definitions, headings, bold terms and tables), with no AI service, so they are as good as the notes they read. Results open in a panel on the right, from which they can be inserted, made into a page or copied.

Tools that need a connection say so in their panel: LanguageTool (spelling and grammar), dictionaryapi.dev and Datamuse (dictionary and thesaurus), MyMemory (translation), Wikipedia (Explain), and jsDelivr for KaTeX and highlight.js, which load the first time an equation or code block needs them. Only the text being checked, looked up or translated is sent.

- Images can be up to 15 MB, attachments up to 25 MB, and audio and video up to 100 MB. A file that can't be used (wrong type, empty, too large, or not saved) shows a message at the bottom of the page and nothing is inserted.

**Saving.** There is no server. Each change is saved about 0.6 seconds after you stop typing, and the ribbon shows **Saving…**, then **Saved**. Text, formatting, pictures, attachments, drawings, comments, the page's colour and paper are all saved with the page. Undo and redo cover every change, drawings included, and last until you open another page. If a save fails it says so, with a **Retry** button. Switching page, section or unit, searching, or leaving the page saves straight away, and each save is tied to the page it came from, so a late save can never land on another note. If the browser blocks storage (some private windows), the page says notes will last only until the tab closes.

**Search.** Searches every unit's page titles and text, image captions and attachment names. Each result shows its unit › section and a snippet. Choosing one (click, or arrows and Enter) opens that unit, section and page with both sidebars updated, and selects the first match.

**Small screens.** Below 900px the Units row scrolls sideways, the Sections and Pages sidebars fold behind two buttons that show the current choice, the editor is full width, the ribbon stays at the top of the screen as you scroll (its tools scroll sideways), and side panels open from the bottom.

### Where the data lives

- `komorebi.folders.v1` (`localStorage`): the units, `[{ "id", "name", "opened", "count" }]`. `opened` is when the unit was last opened here (Home sorts by it); `count` is its number of pages. Shared through `js/notes/units.js`.
- `komorebi.notes.view.v1` (`localStorage`): the last unit, and the last section and page in each unit.
- `komorebi.notes.prefs.v1` (`localStorage`): the ribbon's settings: the open tab, whether it is collapsed, the last colours, pens and code language, the sidebars, zoom, dark mode, recent pages and the read-aloud voice.
- IndexedDB database `komorebi-notes` (version 2), four stores: `meta` (one record, `tree`: each unit's sections and their pages' ids and titles), `pages` (`{ id, unit, section, title, html, text, updated, meta }`, where `meta` holds the page's drawing as SVG, its colour, paper and comments), `files` (`{ id, page, name, type, size, blob }`) and `versions` (`{ id, page, title, html, text, meta, at }`, indexed by page: a copy when you start changing a page, then every ten minutes while you work, the last 40 kept). A page refers to its files with `data-file="<id>"`; their addresses are made when the page opens and are not saved. Deleting a page or section deletes its files and versions.
- The first visit fills Math with the mockup's example (Proof Techniques: Proof by induction, Direct proof, Proof by contradiction; and empty Sets & Relations, Combinatorics and Revision sections) and moves any notes written in the dashboard's earlier folders (`komorebi.notes.v1`) into a **Saved notes** section of their unit. The old key is left in place.
- Pasted HTML is cleaned: scripts, styles, frames and outside images are removed, and only basic formatting is kept. Equations are saved as their LaTeX and code blocks as plain text; both are drawn again when the page opens.

**Artwork.** `assets/img/notes/puppy-meadow.png` (360 × 259, the drawing's own bounds on a transparent background): the brown curly puppy with its pink bone and meadow, at the foot of the Sections sidebar at 138px. The section list scrolls above it, so extra sections never cover it.

## Komorebi Calendar

`calendar.html` shows one illustrated month at a time: the month's watercolour, a serif title with Previous month, Today and Next month beside it, a Sunday-first grid built for the real month and year (four, five or six weeks, leap years included), and a torn-paper card for the month's notes.

**Getting there.** The **Calendar** link in Home's left column opens this month with today selected. In the dashboard's Calendar section, the painted **Calendar** heading opens the month the panel is showing, with the day you picked there (`calendar.html?month=2026-12&date=2026-12-10`); if you haven't picked a day in that month, it passes only the month. The section's arrows, dates and agenda work as before. **← Dashboard** goes back to it (`index.html#calendar`). The page keeps `?month=` and `&date=` in the address as you move around, so any day can be bookmarked or shared; a link with only `?month=` shows that month with nothing selected.

**Days.** Today has a filled date; the selected day has a ring. A day shows its first events (all-day events as filled labels, then times) and "+N more" when they don't fit, plus a small ✓ count of its tasks (done/total). On phones each day shows a dot with the number of events and the task count instead. Choosing a day opens its agenda:

- **Events**: add, edit and delete. A title and a date are required; then either **All day** or a start time, with an optional end time (after the start), location and details. They're listed all-day first, then by start time. Changing an event's date moves it to that day.
- **Tasks**: add, tick and remove the day's tasks. These are the tasks in the dashboard's Calendar agenda: a task added or ticked here shows on the dashboard, and the other way round. Home's To-do List is separate.

**Monthly notes.** Write on the card. Each month keeps its own notes (December 2026 and December 2027 are separate) and they save as you type. The card has no visible label; screen readers announce it as, for example, "December 2026 monthly notes".

### Where the data lives

Everything is in this browser's `localStorage`, read and written by `js/calendar/store.js`, which the dashboard and the Calendar page both load:

| Key | Holds |
|---|---|
| `komorebi.tasks.v1` | the daily tasks, shared with the dashboard's Calendar agenda: `{ "YYYY-MM-DD": [{ "id", "text", "done" }] }` |
| `komorebi.events.v1` | events by id: `{ "ev-…": { "id", "date", "title", "allDay", "start", "end", "location", "details", "created", "updated" } }`, times as `"HH:MM"` |
| `komorebi.monthNotes.v1` | monthly notes: `{ "YYYY-MM": "text" }` |

Dates are local days (`YYYY-MM-DD`) in the browser's own time zone; the site has no time-zone setting. On every load the store tidies the task list without losing anything: a task saved as plain text becomes an unticked task, a task without an id gets one, and every tick is kept. Days whose key isn't a date are left as they are, and running it again changes nothing. The first visit still adds the five example tasks for today, as the dashboard always did. Coming back to the dashboard (the Back button, switching tabs, or a change in another tab) redraws its calendar and agenda from storage.

`tests/calendar-tests.html` checks the store in a browser: the task format, the migration, event rules and ordering, notes, leap years and four-to-six-week months. It puts your saved calendar back as it was when it finishes.

### Month artwork

The twelve watercolours and four cards were taken from the embedded images in `Komorebi_Calendar_Dec2026_Nov2027.pdf` and live in `assets/img/calendar/`: `jan.jpg` … `dec.jpg` (762 × 506) and `card-lily.png`, `card-pin.png`, `card-stars.png`, `card-frame.png` (560 px wide, transparent). Each calendar month keeps its design every year; `THEMES` at the top of `js/calendar/calendar.js` sets its palette and card. In every month the card sits at the top left with the grid to its right:

| Month | Artwork | Card |
|---|---|---|
| January | slate-blue fish, plum blossom | blue paper, safety pin |
| February | pink lilies | pink paper, lily, paperclip |
| March | waterfall, sleeping white cat | gilt frame, butterfly, pin |
| April | wisteria, wind chime, violets | blue paper, safety pin |
| May | yellow tulips | kraft paper, stars, clip |
| June | scallop shell, starfish | blue paper, safety pin |
| July | koi, lotus | kraft paper, stars, clip |
| August | morning glories | gilt frame, butterfly, pin |
| September | fawn in a scarf, ginkgo | gilt frame, butterfly, pin |
| October | puppy in a sweater, lantern | kraft paper, stars, clip |
| November | teddy bear, winter berries | kraft paper, stars, clip |
| December | sleeping puppy, rose ornaments | pink paper, lily, paperclip |

The page fills the browser window. The watercolour sits behind it with `pointer-events: none`; the dates, notes and controls are live HTML on top. Everything is sized in mockup units (`--u`, one pixel of the 1536 × 1024 mockup, the largest that fits the window). The watercolour is drawn at that scale twice, pinned to the top-right corner for its upper art and to the bottom-left corner for the animal or flowers, each fading out across the plain paper between them, so it is never cropped or stretched whatever the window's shape. The card sits in its corner, and the grid stretches between fixed margins to fill the rest of the page; the number of event labels in each day follows the room it has. The card's paper edge overlaps the grid's border by a few pixels, never a date. The grid is the same size in every month and always starts right of the animals in the lower left; December's sleeping puppy is drawn at 88% (`lowerArtScale`) so its whole face sits just left of the grid while its back and tail tuck under it. The faces of the fawn, the puppy in a sweater, the teddy bear and the December puppy always stay in view. February, April, June and August keep a wider right margin (`gridRight`) so their lilies, wisteria and wind chime, shell and morning glories stay in view. `CARDS` sets each card's writing area, clear of its flowers, stars, clips and pins. On phones the page becomes one column (title, all seven days, then the card), with the watercolour's upper-right corner behind the title and its animal below the card.

## Komorebi Daily Case

`mystery.html` is an original daily logic mystery in the Komorebi garden. Open it from the Murdle tile, or directly.

- **Today's case** is chosen by date. A new case is released at midnight in the time zone set in `js/mystery/config.js` (`Asia/Singapore` now). Everyone who opens the page on the same edition date gets the same case. If the page is open at midnight, a note offers the new case without interrupting the current one.
- **Practice** is a gentle case for first-time players. **Archive** lists every case published so far. Each case keeps its own progress, so trying another one never touches today's.
- **Play today's official Murdle ↗** opens murdle.com in a new tab for the official daily puzzle. Its editions and release time are separate from Komorebi's.
- If no case is scheduled for today, the page says so and offers the most recent case under its real date.

### How to play

Each person was in exactly one place, with exactly one motive. Click, tap or press Space or Enter on a grid square to cycle it through blank → × (ruled out) → ✓ (match). The arrow keys move between squares. With **Auto ×** on, a ✓ rules out the rest of its row and column in that block; Undo takes back the ✓ and its × marks in one step, and marks you placed yourself are never overwritten. Contradicting marks are outlined in red. **Hint** points to a clue or a deduction without filling anything in. Choose Who?, Where? and Why?, then press Check solution. A wrong guess keeps your grid.

Progress (grid marks, undo history, accusation choices, hints used, wrong guesses, solved) is saved in this browser's `localStorage` under `komorebi.mystery.v1`, separately for each case.

### Adding a case

1. Copy a file in `js/mystery/cases/`, for example `2026-12-04-missing-lantern.js`, and name it after its date.
2. Edit the fields:
   - `id`: a stable, unique id in lowercase letters and hyphens. Progress is saved under it, so don't change it once the case is published.
   - `edition`: the release date, `"YYYY-MM-DD"`.
   - `title`, `difficulty`, `intro`, `resolution`: shown on the page.
   - `art` (optional): the Case File illustration beside the intro, a file in `assets/img/mystery/`. Without it the tea pavilion is shown.
   - `categories`: `people`, `places` and `motives`, each with the same number of `items` (3 now; the grid also handles 4 or 5). Each item has an `id`, a `name`, an optional `art` file from `assets/img/mystery/`, and an optional `note` for the evidence cards.
   - `clues`: each has display `text` and a `rule` the checker can test: `same` / `different` (two items go together or not), `either` (an item goes with one of several), and `culprit` / `notCulprit` (the culprit's set does or doesn't include an item).
   - `answer`: `{ who, where, why }`, as item ids.
3. Add a `<script>` line for the file in **both** `mystery.html` and `tests/mystery-tests.html`, next to the other case files.
4. Open `tests/mystery-tests.html`. It solves every case by trying every combination, and fails any case whose clues allow more than one solution or whose `answer` doesn't match. It also checks the midnight boundary.

### Changing the schedule

A case's `edition` field is its release date. To move a case, change that date. To skip a day, leave the date empty. The time zone is `timeZone` in `js/mystery/config.js`. The seven dated cases run from 1 to 7 December 2026, and there's one practice case.

### Connecting another source later

The page reads cases through a *provider* (`js/mystery/provider-local.js` explains the shape). For a licensed or publisher-authorised feed, add its own provider file, load it in `mystery.html`, set `provider` in `js/mystery/config.js`, and give it an `attribution`. The page then shows that feed's edition dates and credit line. The official Murdle puzzles aren't copied into this page. They are only linked.

### Daily Case artwork

All of it was cut from `Murdle Mockup.png` as transparent PNGs in `assets/img/mystery/`. To replace one, save a new transparent PNG under the same name.

| File | Where it appears |
|---|---|
| `cat-sleeping.png` | title bar, beside "Komorebi" |
| `wisteria-lantern.png` | upper-left corner: wisteria with the amber lantern |
| `blossom-branch.png` | upper-right corner |
| `flourish.png` | either side of the case title (one is mirrored) |
| `koi-pond.png` | lower-left corner, beside the accusation; also the Koi Pond item |
| `pavilion.png` | Case File illustration; also the Pavilion item |
| `sprig-blossom.png`, `torii.png`, `fan.png` | the People, Places and Motives evidence cards; also the Cherry Walk, Garden Gate and fan motives |
| `maple-leaves.png` | the empty corner of the grid, above the grid tools; also the Maple Grove item |
| `sprig-small.png` | the left end of the accusation bar |
| `lantern-*.png`, `place-*.png`, `post-lantern.png`, `ribbon.png` | item pictures beside the names in the grid and evidence cards (each case file chooses its own) |
| `bullet-blossom.png`, `place-stone-lantern.png` | not currently placed, ready for new cases |

Positions and sizes are in the "Artwork" block of `css/mystery.css`.

## The Daily Edit

The Daily Edit is a small daily newspaper with three pages in `daily-edit/`:

| Page | What it shows |
|---|---|
| `daily-edit/singapore.html` | Singapore News & Politics: a lead story with its photo, caption and credit, and two In Brief stories |
| `daily-edit/global.html` | Global News & Politics, laid out the same way |
| `daily-edit/archive.html` | Every published edition, newest first and grouped by month, with search, a month menu and an All / Singapore / Global filter |

The masthead tabs always open the latest published edition of each section. Archive links open a dated edition (`singapore.html?date=2026-12-05`), which shows its real date, "← Back to Archive" and a link to the other section of the same day when that section was published. The archive's filters live in the address (`?q=&month=&section=`) and travel with those links, so "Back to Archive" and a refresh show the same view. The dashboard preview shows the two current leads and links to both pages. All links are relative, so the pages work at `/ashie/` on GitHub Pages and from a local folder. Stories, photos and controls stay inside Komorebi; each story ends with a small optional **Sources** note.

**Dates.** Every edition belongs to a day in Singapore (`Asia/Singapore`). If today's edition isn't published yet, each page shows the latest published edition with its real date and a short note. An edition published early stays hidden until its date. The sample edition (`?sample=1`, linked at the foot of the archive) is always labelled "Sample edition".

### Where things live

| What | Where |
|---|---|
| Published editions, one file per day | `content/daily-edit/published/YYYY-MM-DD.json` |
| Drafts waiting for review | `content/daily-edit/drafts/YYYY-MM-DD.json` |
| The sample edition | `content/daily-edit/samples/sample.json` |
| Feeds the daily draft may read | `content/daily-edit/sources.json` |
| What the pages load (generated) | `js/daily-edit/editions.js` |
| News photos | `assets/img/daily-edit/photos/` |
| Decoration (cat, butterflies, scenery, border, shell) | `assets/img/daily-edit/` |
| The command that checks, publishes and builds | `tools/daily-edit/edition.js` |
| The workflows | `.github/workflows/daily-edit-draft.yml`, `.github/workflows/daily-edit-prepare.yml` |

### An edition

```jsonc
{
  "id": "daily-edit-2026-12-06",            // always "daily-edit-" + date
  "date": "2026-12-06",                     // the day in Singapore
  "publishedAt": "2026-12-06T07:30:00+08:00",
  "status": "published",
  "sections": {
    "singapore": { "lead": { … }, "briefs": [ { … }, { … } ] },
    "global":    { "lead": { … }, "briefs": [ { … }, { … } ] }
  }
}
```

Leave a section out if it wasn't published that day; the archive then lists only the other one. Each story has:

- `slug` (lower-case words joined by hyphens, unique in the edition) and `headline`, in our own words.
- A **lead** has a `standfirst` (one or two sentences, shown on the dashboard) and `sections`: usually **What happened**, **Why it matters** and, when there's a confirmed next step, **What to watch next**, each with `paragraphs`. 180–300 words in all.
- A **brief** has `body` paragraphs, 60–100 words, with enough context to stand on its own.
- `sources`: `{ "name", "url", "kind" }`, where `kind` is `primary` (Parliament, a ministry, ELD, MAS, a court, the UN…), `reporting` (CNA, The Straits Times, Reuters, AP, BBC…) or `opinion` (shown as "(opinion)"). Two outlets running the same wire story count as one source.
- `photo` (leads only), or `null` for a text-led story. See below.
- `review`: `{ "facts": true, "photo": true }` once a person has checked the facts and the photo permission.
- Optional `corrections`: `[{ "date": "2026-12-07", "note": "An earlier version gave the wrong date for …" }]`. Each shows as a short note above the story with its date.

### Photos and permissions

Use a real photograph of the event, people or place only when this particular image is cleared for the use. A public image address, a social preview, an RSS thumbnail or a photographer's credit on its own is not permission. The permission has to cover showing it on a public website, cropping it, and keeping it in the archive afterwards; store a copy in `assets/img/daily-edit/photos/` only if the terms allow you to host it. Licensed sources such as Reuters Connect or AP Newsroom, a publisher's written permission, a government or institutional media library whose terms allow this use, or freely licensed photos (CC0, public domain, CC BY, CC BY-SA, but not NC or ND) all work. Keep the reporting source and the photo source separate: a story can cite CNA and use a photo from somewhere else.

```jsonc
"photo": {
  "src": "assets/img/daily-edit/photos/2026-12-06-johor-singapore-causeway.jpg",
  "width": 1600, "height": 800,              // the file's pixel size; reserves the space so the page doesn't jump
  "alt": "What the photo shows, for screen readers",
  "caption": "What the photo actually shows.",
  "filePhoto": true, "taken": "2026-08-22",  // older photos are labelled "File photo, August 2026"
  "credit": "Photographer", "agency": "Agency or organisation",
  "assetUrl": "https://… (the photo's original page)",
  "licence": "CC BY-SA 4.0", "licenceUrl": "https://…",
  "permission": "What the licence or permission allows: public display, cropping, keeping it in the archive.",
  "modified": "Cropped to 2:1 and resized."
}
```

Crop to about 2:1 where the subject survives the crop; a 1600 × 800 JPEG at about 80% quality loads quickly. If no cleared image exists, use `"photo": null`: the story becomes text-led, with a larger italic standfirst. The watercolour artwork is decoration only and never stands in for a news photo.

The current photos are all freely licensed from Wikimedia Commons: the Causeway (BenTanXiaoMing, CC BY-SA 4.0), the Security Council chamber (James D. Forrester, CC BY 4.0) and the Supreme Court (Zairon, CC BY-SA 4.0). Each is cropped, and the cropped copies are shared under the same licences. The 5 December Global lead has no photo, because no cleared image of the event was found.

### Publishing: draft → review → publish

1. **Draft.** "Daily Edit: draft" runs every day at 23:15 UTC (07:15 in Singapore; GitHub can start scheduled runs late) and can be started by hand from the Actions tab (Run workflow), with an optional date. It creates `content/daily-edit/drafts/<date>.json` with empty stories and a review checklist, then opens a draft pull request on the branch `daily-edit/<date>`. Running it again for the same date does nothing, and published dates are never touched.
   - **Candidate headlines.** It can list candidate headlines from feeds in `content/daily-edit/sources.json`. Every feed starts switched off. Switch one on (`"enabled": true`) only after checking its terms allow automated use in a public GitHub workflow. CNA, for example, describes its RSS service as for personal, non-commercial use. Candidates are leads to check, never published text.
   - **Feed keys.** If a licensed feed needs a key, add it as a repository secret (Settings → Secrets and variables → Actions), name it in the feed's `auth.secret`, and pass it in the workflow's `env` (there is a commented example). Keys never go in the site.
   - **Repository setting.** For the workflow to open pull requests, turn on Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests".
2. **Review.** Write the stories in the draft (on GitHub, or locally after fetching the branch). Check names, dates and figures, and whether each policy is proposed, passed or already in effect, against primary documents and independent reporting. Attribute claims to whoever made them and mark opinion as opinion. Record each photo's permission. Then set `review.facts` and `review.photo` to `true` on every story and `status` to `"reviewed"`. Anything you can't verify stays in draft: delete that story's section, or leave the whole draft unreviewed.
3. **Publish.** On the pull request, "Daily Edit: prepare" publishes every draft marked `"reviewed"`. It checks the draft, moves it to `content/daily-edit/published/`, rebuilds `js/daily-edit/editions.js` and commits the result to the pull request, then runs the checks. Merge the pull request to put the edition on the site; the archive updates from the published files. A date that is already published is refused, so reruns can't duplicate or overwrite an edition.

The same steps work on your Mac, from the project folder:

```bash
osascript -l JavaScript tools/daily-edit/edition.js new 2026-12-07
```

```bash
osascript -l JavaScript tools/daily-edit/edition.js publish 2026-12-07
```

```bash
osascript -l JavaScript tools/daily-edit/edition.js check
```

`check` validates every published edition and the sample: ids, dates, word counts, sources, photo records and reviews. It also says which drafts are ready and fails if `js/daily-edit/editions.js` is out of date. The last line is "OK". `tests/daily-edit-tests.html` runs the same rules in a browser, plus the archive filters and the Singapore midnight.

**Corrections.** Edit the story in `content/daily-edit/published/<date>.json`, add a `corrections` note with today's date, then rebuild:

```bash
osascript -l JavaScript tools/daily-edit/edition.js build
```

**The pages' artwork** was cut from the three Daily Edit mockups: `cat-branch.png` (the white cat on its cherry-blossom branch, upper left), `butterflies.png` (upper right), `scenery-left.png` (the misty hills, waterfall, willow and bridge down the left), `border-bottom.png` (the foot of the page) and `shell.png` (the pink shell and bubbles, lower right). They scale together by `--u` in `css/daily-edit.css`, sit behind the page with `pointer-events: none`, and the reading area is padded clear of them. On phones the left scenery is hidden, the sections stack (In Brief under the lead) and the archive's links stack under each date.

## Swapping the artwork

Each illustration is its own PNG in `assets/img/`. To replace one, save your new file under the same name. Apart from `dashboard-background.png`, `masthead-band.jpg` and `cat-portrait.png`, every image is a transparent PNG and shows exactly as it is, so a replacement should have a transparent background too.

### Home

The Home artwork is in `assets/img/home/`, cut from the supplied illustrations: each piece trimmed to its visible artwork, with its own transparent background.

| File | Where it appears |
|---|---|
| `komorebi-layer-01-2-vines.png`, `-koi.png`, `-lanterns.png`, `-lanterns-branch.png` (809 × 327, the lanterns with the longer branch) | the cover (Layer 1-2), cut from one painting and keyed to transparency: the vine garland (2150 × 338, composed from the wisteria; `-wisteria.png` and `-wisteria-run.png` are its sources and are no longer placed), the koi pair with their bubbles (329 × 308) and the four lanterns on their branch (559 × 327). `komorebi-layer-01-background.png` (Layer 1) and the older cover pieces `cover-wisteria.png`, `cover-wisteria-tail.png`, `koi-a.png`, `koi-b.png`, `chime-branch.png` and `chime-0.png` … `chime-3.png` are no longer placed but kept in the folder |
| `komorebi-layer-04-swash-1/2/3.png`, `komorebi-layer-04-icon-*.png` | the section headings (Layer 4): three swashes (480px wide) and five icons (96px on the long side), cut from `Layer 4.png` with 10px of padding so their feathered edges stay whole, checked on the ivory page. `accent-brushstroke.png` and the older `assets/img/icon-*.png` heading icons are no longer placed |
| `snoopy-blossoms.png` | the watercolour Snoopy peeking out of the petals, between the To-do List and Study Notes |
| `books-shell.png` | lower right of Study Notes: the scallop shell on three books with a trailing vine. `book-stack-shell.png`, the earlier version, is no longer placed |
| `accent-sprig.png` | the olive sprig at the foot of the left column |
| `accent-coral.png` | beside the Calendar agenda's lower corner |
| `komorebi-layer-02-footer.png` | Layer 2, the bottom row's artwork, trimmed to the motifs (2172 × 162). Not placed itself: it is the source for the eight pieces below |
| `komorebi-layer-02-koi.png`, `-bubbles-1/2/3.png`, `-flecks-1/2.png`, `-starfish.png`, `-shell.png` | the bottom row, each motif cut from `komorebi-layer-02-footer.png` so it can be sized and placed on its own. A 60px row runs the whole window width under the dashboard's bottom rule. Each motif keeps its place in the strip (left as its share of the strip's width, top as its offset from the strip's centre line), scaled by `--fx` (.25, so the starfish and shell are about 26px). The koi has its own scale, `--fx-koi` (.35: 120 × 57px). On laptop windows 740px tall or less the row is 52px and the koi .31 (107 × 50px), so the Daily Edit photos keep their room. Twelve more copies of the bubbles and flecks, smaller, and nineteen soft coloured specks (`.dot`: blush, coral, gold, lavender, sage and sky) fill the rest of the row. Phones (≤600px) show the koi, one cluster of bubbles, the starfish, the shell, two of the extra bubbles and seven specks, in a 52px row at `--fx: .22` with the koi at .3 (103 × 49px). The older `footer-*.png` pieces are no longer placed but kept in the folder |

From the earlier accent sheet, Home still uses the olive sprig and coral. Elsewhere on Home: `sprig-horizontal.png` above the clock and beside the newspaper masthead, `puzzle-sudoku.png` and `icon-search.png` on the puzzle tiles, and the section icons `icon-calendar.png`, `icon-puzzle.png`, `icon-news.png`, `icon-book.png` and `icon-folder.png`. The To-do List heading's ticked box is drawn in the page.

Every decorative image has an empty `alt`, sits inside an `aria-hidden` layer or carries `aria-hidden`, and has `pointer-events: none`, so none of them can take focus or block a click.

The older dashboard art (`dashboard-background.png`, `masthead-*`, `border-*`, `cat-portrait.png`, `book-stack.png`, `singapore-parliament.png`, `globe.png`, the other `accent-*` and `bubble-*` files, `speck-gold.png` and the toolbar icons) is kept in `assets/img/`, but Home doesn't place it now.

When an image file is missing, the page shows a dashed box with the path it expected, such as `missing: assets/img/book-stack.png`. That tells you exactly which file to add.

## Keyboard

- Press **Tab** to move through the controls. Focus is always outlined.
- In the calendar (the dashboard's and the Calendar page's), the **arrow keys** move between days, **Page Up** and **Page Down** change the month, and **Home** and **End** jump to the start or end of the week. On the Calendar page, **Shift + Page Up/Down** changes the year, **Enter** or **Space** opens the day's agenda and **Esc** closes it (or leaves the event form first).
- In the note editor, **Esc** cancels. The Study Notes ribbon's shortcuts are listed under Komorebi Study Notes; the arrow keys move between ribbon tabs and through open menus.
