/*
 * Komorebi — configuration
 * ------------------------------------------------------------------
 * PUZZLE_DESTINATIONS: where each Puzzle Shortcuts tile goes.
 * The keys match the tiles' data-puzzle attributes in index.html
 * (top left, top right, bottom left, bottom right).
 * Change any URL below and reload the page. Links open in a new tab,
 * except those marked newTab: false (pages of this site).
 */
window.PUZZLE_DESTINATIONS = {
  murdle:     { label: "Murdle",     url: "mystery.html", newTab: false },   // Komorebi Daily Case; the page links to the official site
  sudoku:     { label: "Sudoku",     url: "sudoku.html", newTab: false },  // Komorebi daily Sudoku (sudoku.html)
  strands:    { label: "Strands",    url: "strands.html", newTab: false },  // Komorebi Strands (strands.html)
  wordsearch: { label: "Wordsearch", url: "wordsearch.html", newTab: false }  // Komorebi Wordsearch (wordsearch.html)
};
