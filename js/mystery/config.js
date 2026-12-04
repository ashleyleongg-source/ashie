/*
 * Komorebi Daily Case — settings
 * ------------------------------------------------------------------
 * timeZone     A new Komorebi case is released at midnight in this
 *              IANA time zone (e.g. "Asia/Singapore", "Europe/London").
 *              Everyone opening the page on the same edition date gets
 *              the same case, wherever they are.
 * provider     Which case source to use. "local" reads the case files in
 *              js/mystery/cases/. A licensed or publisher-authorised feed
 *              would be added as its own provider (see provider-local.js)
 *              and selected here.
 * officialUrl  The "Play today's official Murdle ↗" link. The official
 *              site keeps its own edition and release schedule, which is
 *              independent of Komorebi's.
 * dashboardUrl Where "← Dashboard" goes.
 * autoRuleOut  Default for "Auto ×": when a ✓ is placed, rule out the rest
 *              of its row and column in that block. Players can switch it
 *              off on the page; their choice is remembered.
 */
window.KOMOREBI_MYSTERY_CONFIG = {
  timeZone: "Asia/Singapore",
  provider: "local",
  officialUrl: "https://murdle.com/",
  officialLabel: "Play today’s official Murdle ↗",
  dashboardUrl: "index.html#puzzles",
  autoRuleOut: true
};
