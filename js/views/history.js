/* ============================================================
   History: read-only-ish list of past/upcoming weeks. Clicking
   a row reopens that week in the schedule view (same grid,
   fully editable — no separate read-only renderer needed).
   ============================================================ */
(function (App) {
  "use strict";

  function countWarnings(schedule, type) {
    return (schedule.warnings || []).filter((w) => w.type === type).length;
  }

  function weekRow(weekStart, schedule) {
    const unfilled = countWarnings(schedule, "unfilled");
    const doubles = countWarnings(schedule, "doubleShift");
    return `
      <div class="card history-row" data-week="${weekStart}">
        <div class="history-range" dir="ltr">${App.ui.escapeHtml(App.dateUtils.formatWeekRange(weekStart))}</div>
        <div class="history-meta">
          <span class="badge">${schedule.status === "edited" ? "נערך ידנית" : "נוצר אוטומטית"}</span>
          ${doubles ? `<span class="warning-pill warning-pill-double">משמרות כפולות: ${doubles}</span>` : ""}
          ${unfilled ? `<span class="warning-pill warning-pill-unfilled">לא מאויש: ${unfilled}</span>` : `<span class="warning-pill warning-pill-ok">מלא</span>`}
        </div>
      </div>`;
  }

  App.views.history = {
    render(root, state) {
      const weekStarts = App.sortedWeekStarts(state);
      root.innerHTML = `
        <div class="view-header"><h2>היסטוריית סידורים</h2></div>
        ${weekStarts.length
          ? `<div class="card-list">${weekStarts.map((w) => weekRow(w, state.weekSchedules[w])).join("")}</div>`
          : `<div class="empty-state">עדיין לא נוצרו סידורים.</div>`}
      `;

      root.querySelectorAll(".history-row").forEach((row) => {
        row.addEventListener("click", () => {
          App.views.schedule.setWeek(row.dataset.week);
          App.navigate("schedule");
        });
      });
    },
  };

})(window.App = window.App || {});
