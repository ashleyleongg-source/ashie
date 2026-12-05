/*
 * Komorebi Wordsearch — themes and settings
 * ------------------------------------------------------------------
 * Each theme has a title, a board size and a word list. Words can be typed
 * in any case; they are normalised to the letters A–Z for the board, so
 * "Sea Horse" and "SEAHORSE" are the same target. The word bank shows the
 * list in alphabetical order whatever order it is written in here.
 *
 * Rules checked before a board is built (js/wordsearch/generator.js):
 *   - every word has at least 3 letters and fits the board,
 *   - no two words are the same,
 *   - no word sits inside another (CLAM inside CLAMSHELL could never
 *     have a single path), forwards or backwards.
 *
 * To add a theme, add an entry below and set `theme` to its key.
 */
window.WORDSEARCH_CONFIG = {
  storageKey: "komorebi.wordsearch.v1",   // separate from Sudoku and the Daily Case
  theme: "under-the-sea",                  // the theme New puzzle uses
  themes: {
    "under-the-sea": {
      title: "Under the Sea",
      size: 14,                            // 14 × 14 letters
      words: [
      "ANEMONE", "BARNACLE", "CLAM", "CORAL", "DOLPHIN",
      "FLOUNDER", "JELLYFISH", "KELP", "KRILL", "LAGOON",
      "LOBSTER", "MANTA", "NAUTILUS", "OCTOPUS", "PEARL",
      "PLANKTON", "REEF", "SEAHORSE", "SEASHELL", "STARFISH"
      ]
    }
  }
};

/*
 * A finished board for each theme, used if no new board can be built.
 * It is checked when the page loads (one path per word, each spelled out).
 * Paths are [first row, first column, last row, last column], counting from 0.
 */
window.WORDSEARCH_FALLBACKS = {
  "under-the-sea": {
    id: "under-the-sea:fallback1", version: 1, theme: "under-the-sea", title: "Under the Sea", size: 14, seed: "fallback1",
    grid: [
      "MSPKAJNIWKUJEL",
      "ARRDOLPHINEREC",
      "LYRNNAUTILUSPR",
      "CLBNEOMLLHBREH",
      "SRANOACYDREDAS",
      "SERLNTFTERNKRI",
      "NENTLIKTOUUFLF",
      "OFALSASNOPEIKR",
      "ONCHTBRLALUERA",
      "GALUOUFOLLLSLT",
      "AAELARLMCPPIDS",
      "LVLLEHSAESPERT",
      "YAJNTALEULEWIK",
      "SRRENOMENAELGA"
    ],
    words: [
      { word: "ANEMONE", path: [13, 9, 13, 3] },
      { word: "BARNACLE", path: [3, 2, 10, 2] },
      { word: "CLAM", path: [3, 0, 0, 0] },
      { word: "CORAL", path: [10, 8, 6, 4] },
      { word: "DOLPHIN", path: [1, 3, 1, 9] },
      { word: "FLOUNDER", path: [9, 6, 2, 13] },
      { word: "JELLYFISH", path: [0, 11, 8, 3] },
      { word: "KELP", path: [7, 12, 10, 9] },
      { word: "KRILL", path: [12, 13, 8, 9] },
      { word: "LAGOON", path: [11, 0, 6, 0] },
      { word: "LOBSTER", path: [10, 3, 4, 9] },
      { word: "MANTA", path: [3, 6, 7, 2] },
      { word: "NAUTILUS", path: [2, 4, 2, 11] },
      { word: "OCTOPUS", path: [3, 5, 9, 11] },
      { word: "PEARL", path: [2, 12, 6, 12] },
      { word: "PLANKTON", path: [10, 10, 3, 3] },
      { word: "REEF", path: [4, 1, 7, 1] },
      { word: "SEAHORSE", path: [5, 0, 12, 7] },
      { word: "SEASHELL", path: [11, 9, 11, 2] },
      { word: "STARFISH", path: [10, 13, 3, 13] }
    ]
  }
};
