# Komorebi ✻

A personal dashboard built in plain HTML, CSS and JavaScript. There is no build step and nothing to install.

## Opening it

Double-click `index.html`. It opens in any modern browser (Chrome, Safari, Firefox or Edge).

- Fonts (Cormorant Garamond and Lora) load from Google Fonts. When you're offline, the page falls back to Georgia.
- Tasks and notes are saved in your browser's `localStorage`. They belong to that one browser on that one computer. Clearing site data erases them.
- The **settings** link in the toolbar opens a small dialog listing where the puzzle links, the newspaper stories and the artwork live.

## Files

```
index.html               the dashboard
mystery.html             Komorebi Daily Case, the logic mystery (see below)
sudoku.html              Komorebi Sudoku, a new puzzle every day (see below)
wordsearch.html          Komorebi Wordsearch, Under the Sea (see below)
strands.html             Komorebi Strands, a new themed board every day (see below)
investment.html          Investment Learning, the landing page for the fifth sidebar tab
css/styles.css           all dashboard styling, including the responsive rules at the bottom
css/mystery.css          styling for the Daily Case page
css/sudoku.css           styling for the Sudoku page
css/wordsearch.css       styling for the Wordsearch page
css/strands.css          styling for the Strands page
js/config.js             PUZZLE_DESTINATIONS: the four puzzle links
js/daily-edit-data.js    DAILY_EDIT_EDITION: the newspaper content
js/app.js                calendar, checklist, puzzles, newspaper and notes logic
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
assets/img/              watercolor illustrations, one PNG per piece of art
assets/img/mystery/      the Daily Case artwork
assets/img/sudoku/       the Sudoku page border artwork
assets/img/wordsearch/   the Wordsearch page border artwork
assets/img/strands/     the Strands page border artwork and the Hint lantern
```

## Sidebar tabs

Five small tabs sit under the cat in the sidebar, inside `<nav aria-label="Sections">` in `index.html`:

| Tab | Goes to |
|---|---|
| Calendar | `#calendar` |
| Mini Games | `#puzzles` |
| The Daily Edit | `#daily-edit` |
| Study Notes | `#study-notes` |
| Investment Learning | `investment.html`, which has links back to the dashboard |

To add or rename a tab, copy one `<li>` in that list. Each icon is a 64px image in `assets/img/` (`nav-calendar.png`, `nav-games.png`, `nav-daily.png`, `nav-notes.png`, `nav-investment.svg`) with an empty `alt`, because the label already names the link. On phones the same tabs wrap into rows under the cat, each at least 44px tall.

`investment.html` reuses the Daily Case page frame. Its three lesson cards are placeholders marked "Coming soon": replace the text in each `<li class="m-card">` when a lesson is ready.

## After changing CSS or JS

Every stylesheet and script link ends in a version, such as `css/styles.css?v=20261206d`. Browsers keep old copies of these files, so after you change one, update the version in `index.html`, `mystery.html`, `investment.html`, `sudoku.html`, `wordsearch.html` and `strands.html` (any new value works, such as today's date). Otherwise visitors may still see the old styling.

## Fitting one screen on a laptop

On desktop windows up to 1000px tall, the dashboard, the Daily Case and Investment Learning fit the window without scrolling. Most laptop browsers leave 650–800px of height once the toolbar is counted. I checked each page at 1366 × 768 and 1280 × 720 in the browser's own viewport, at 100% zoom.

- The rules are at the end of `css/styles.css` and `css/mystery.css`, under "Fit one screen". They use `max-height: 1000px` and size things from `100dvh`, the window's height. They apply from 1101px wide on the dashboard and from 1160px wide on the Daily Case.
- **Dashboard:** the window bars and masthead are slimmer. The calendar row is as tall as its month needs, and The Daily Edit and Study Notes take the rest, so the two illustrations fill their shared row at the foot of the columns. The portrait scales with the window, and the task list scrolls inside its card, which matches the height of the month. A strip of illustrated paper (about 38px at 768 tall, 31px at 720) sits below the window frame.
- **Daily Case:** the header collapses to three short lines, and the corner artwork is sized against the window (wisteria and lantern about 34% across, blossom 28%, koi pond 24%, with the accusation starting just past the pond). The grid's squares are sized from the window height, and the case file and clues share one column the height of the grid, which scrolls on its own if a case needs more room. A hint or the accusation's answer makes the squares a little smaller, so the grid and the accusation stay in view.
- **When things don't fit:** nothing is cut off. An open note, a full story, a narrow window or browser zoom just makes the page taller, and it scrolls as usual. Taller windows and phones keep their earlier layouts.

In this layout the masthead and the bottom strip use six images made from `dashboard-background.png`:

| File | What it is |
|---|---|
| `masthead-band.jpg` | the top of the background with the koi and wind chimes painted out (paper texture from lower in the same image) |
| `masthead-koi.png` | the two koi and their bubbles, cut out |
| `masthead-chimes.png` | the six wind chimes, cut out |
| `border-koi.png` | the coral koi from the bottom border, cut out (its tail lifts over the window frame) |
| `border-starfish.png` | the honey starfish from the bottom border, cut out |
| `border-trail.png` | the bottom border's bubbles and gold flecks, moved closer together so they fit the shorter strip |

If you replace `dashboard-background.png`, remake these six, or the old artwork will show on laptops.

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
| Sidebar | The sidebar has its own thin ivory frame. `accent-wisteria-2` trails down the outer left edge beside the tabs, never across them. Below the tabs the frame stays open, with one faint bubble and three gold flecks. In the bottom-left inner corner: one `accent-seaweed-2` stem rising and one sweeping right along the floor |
| Calendar | `accent-goldfish` at the upper-left edge (its tail crosses the frame); three small bubbles below it; an upright `accent-seaweed-2` stem growing from the bottom border |
| Calendar checklist | `accent-coral-2` along its lower edge and `accent-starfish` at its bottom-right corner, in a strip kept clear below the add-task row |
| Puzzle Shortcuts | in the right margin: `accent-seaweed-2` bending down from the corner, two blue bubbles, two faint gold specks and `accent-shrimp-2` at the bottom right |
| The Daily Edit | two small `sprig-horizontal` sprigs beside the masthead (one mirrored) |
| Study Notes | `book-stack.png` on the left, raised a little off the floor, with a tall `accent-seaweed-2` stem rising behind it. In the lower-right corner: `accent-scallop-2` and a tilted `accent-starfish` sitting close together, with a taller sprig rising up the frame behind them. Five single bubbles, plus three gold flecks curving from the books toward the shell |

The rest of the sheet files are in `assets/img/`, ready to swap in.

Each panel keeps its decorations in a `<div class="art">` layer: a positioned wrapper that sits behind the content and ignores the mouse, so nothing can block a click. Every image inside it has the `accent` class and its own position in `css/styles.css`. The Study Notes art is anchored to the bottom of the panel, so it moves down when a folder opens. I checked at 1448px and 1024px wide, with every folder and story open, that no accent overlaps any text or control. On phones the panel accents are hidden. The cat, the puzzle icons, a smaller book stack and the two newspaper illustrations stay.

### Cat portrait

`cat-portrait.png` (the framed cat in the sidebar) is the only artwork still cropped from the reference image. It is low resolution. For a sharper result, replace it with a square image at about twice the displayed size.

When an image file is missing, the page shows a dashed box with the path it expected, such as `missing: assets/img/globe.png`. That tells you exactly which file to add.

## Keyboard

- Press **Tab** to move through the controls. Focus is always outlined.
- In the calendar, the **arrow keys** move between days, **Page Up** and **Page Down** change the month, and **Home** and **End** jump to the start or end of the week.
- In the note editor, **Esc** cancels.
