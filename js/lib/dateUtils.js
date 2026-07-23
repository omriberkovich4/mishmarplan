/* ============================================================
   Date helpers. Canonical key format everywhere is a local
   ISO date string "YYYY-MM-DD".
   ============================================================ */
(function (App) {
  "use strict";

  function pad(n) { return String(n).padStart(2, "0"); }

  const dateUtils = {};

  dateUtils.toISO = function (date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  };

  dateUtils.fromISO = function (iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  };

  dateUtils.addDays = function (iso, n) {
    const d = dateUtils.fromISO(iso);
    d.setDate(d.getDate() + n);
    return dateUtils.toISO(d);
  };

  dateUtils.today = function () {
    return dateUtils.toISO(new Date());
  };

  // Snap any date to that week's Sunday (JS getDay(): 0 = Sunday).
  dateUtils.weekStart = function (iso) {
    const d = dateUtils.fromISO(iso);
    d.setDate(d.getDate() - d.getDay());
    return dateUtils.toISO(d);
  };

  // The nearest Sunday that is today or still ahead (not the Sunday that
  // already started the current, possibly-in-progress week).
  dateUtils.nextWeekStart = function () {
    const iso = dateUtils.today();
    const d = dateUtils.fromISO(iso);
    const day = d.getDay(); // 0 = Sunday
    if (day !== 0) d.setDate(d.getDate() + (7 - day));
    return dateUtils.toISO(d);
  };

  dateUtils.dayShort = function (iso) {
    const d = dateUtils.fromISO(iso);
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  };

  // "26/7 - 1/8" style label for a week starting at weekStartIso.
  dateUtils.formatWeekRange = function (weekStartIso) {
    const endIso = dateUtils.addDays(weekStartIso, 6);
    return `${dateUtils.dayShort(weekStartIso)} - ${dateUtils.dayShort(endIso)}`;
  };

  App.dateUtils = dateUtils;

})(window.App = window.App || {});
