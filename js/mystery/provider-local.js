/*
 * Komorebi Daily Case — case providers
 * ------------------------------------------------------------------
 * The page never reads case files directly: it asks the provider named in
 * config.js. A provider is an object with:
 *
 *   name           short id, e.g. "local"
 *   attribution    text shown under the case title, or null
 *   getEdition(date)       the case published on "YYYY-MM-DD", or null
 *   listEditions(upTo)     published cases with edition ≤ upTo, newest first
 *   latestEdition(upTo)    the newest case with edition ≤ upTo, or null
 *   getPractice()          the practice case, or null
 *
 * The local provider serves the original Komorebi cases in
 * js/mystery/cases/. To add a licensed or publisher-authorised feed later,
 * write a provider with the same methods (its cases must use the same
 * shape as the local ones), register it with
 *   KomorebiMystery.providers.myfeed = { … }
 * in its own file, load that file in mystery.html, and set
 * provider: "myfeed" in config.js. Set its `attribution` (and each case's
 * `edition`) from the feed so the page shows the feed's edition date and
 * credit.
 */
(function (root) {
  "use strict";
  var M = root.KomorebiMystery;
  M.providers = M.providers || {};

  function dated() {
    return M.cases.filter(function (c) { return !c.practice; })
      .sort(function (a, b) { return a.edition < b.edition ? 1 : -1; });
  }

  M.providers.local = {
    name: "local",
    attribution: null,
    getEdition: function (date) {
      return dated().find(function (c) { return c.edition === date; }) || null;
    },
    listEditions: function (upTo) {
      return dated().filter(function (c) { return c.edition <= upTo; });
    },
    latestEdition: function (upTo) {
      return this.listEditions(upTo)[0] || null;
    },
    getPractice: function () {
      return M.cases.find(function (c) { return c.practice; }) || null;
    }
  };
})(window);
