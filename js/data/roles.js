/* ============================================================
   Static domain constants: days, shifts, stations.
   ============================================================ */
(function (App) {
  "use strict";

  App.DAYS = [
    { id: "sun", label: "ראשון" },
    { id: "mon", label: "שני" },
    { id: "tue", label: "שלישי" },
    { id: "wed", label: "רביעי" },
    { id: "thu", label: "חמישי" },
    { id: "fri", label: "שישי" },
    { id: "sat", label: "שבת" },
  ];

  App.SHIFTS = [
    { id: "morning", label: "בוקר" },
    { id: "evening", label: "ערב" },
  ];

  // Each station knows which shift(s) it exists in, and its exact display
  // label per shift (wording differs slightly between morning/evening rows,
  // matching the reference schedule photo).
  App.STATIONS = [
    { id: "prepManager", shifts: ["morning"], labels: { morning: "מנהל הכנות" } },
    { id: "prepCook", shifts: ["morning"], labels: { morning: "טבח הכנות" } },
    { id: "checker", shifts: ["morning", "evening"], labels: { morning: "צ'קר בוקר", evening: "צ'קר" } },
    { id: "grill", shifts: ["morning", "evening"], labels: { morning: "גריל בוקר", evening: "גריל" } },
    { id: "saute", shifts: ["morning", "evening"], labels: { morning: "מחבתות בוקר", evening: "מחבתות" } },
    { id: "coldStation", shifts: ["morning", "evening"], labels: { morning: "פס קר בוקר", evening: "פס קר" } },
  ];

  App.stationsById = App.STATIONS.reduce((acc, s) => {
    acc[s.id] = s;
    return acc;
  }, {});

  // Row order per shift, top-to-bottom, matching the reference photo.
  App.ROLES_BY_SHIFT = {
    morning: ["prepManager", "prepCook", "checker", "grill", "saute", "coldStation"],
    evening: ["checker", "grill", "saute", "coldStation"],
  };

  App.stationLabel = function (stationId, shift) {
    const s = App.stationsById[stationId];
    return s ? (s.labels[shift] || s.labels.morning || s.labels.evening) : stationId;
  };

  App.DEFAULT_MAX_SHIFTS_PER_WEEK = 12;

})(window.App = window.App || {});
