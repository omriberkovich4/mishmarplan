/* ============================================================
   Current schedule grid: the core view. Matches the reference
   photo's layout — RTL day columns, stacked morning/evening
   blocks, editable cells, visible warnings.
   ============================================================ */
(function (App) {
  "use strict";

  let viewedWeek = null; // module-local "which week am I looking at" pointer

  function warningLabel(w, state) {
    const emp = w.employeeId ? App.employeeById(state, w.employeeId) : null;
    const dayLabel = w.day ? (App.DAYS.find((d) => d.id === w.day) || {}).label : "";
    const stationLabel = w.station ? App.stationLabel(w.station, w.shift || "morning") : "";
    switch (w.type) {
      case "unfilled":
        return { kind: "unfilled", text: `לא מאויש: ${stationLabel} — יום ${dayLabel} (${w.shift === "evening" ? "ערב" : "בוקר"})` };
      case "doubleShift":
        return { kind: "double", text: `משמרת כפולה: ${emp ? emp.name : "?"} — יום ${dayLabel}` };
      case "doubleBooked":
        return { kind: "conflict", text: `שיבוץ כפול לאותה משמרת (לא אפשרי בפועל): ${emp ? emp.name : "?"} — יום ${dayLabel}` };
      case "capExceeded":
        return { kind: "cap", text: `חריגה ממכסת משמרות: ${emp ? emp.name : "?"}` };
      case "manualConflict":
        return { kind: "conflict", text: `שיבוץ ידני מתנגש עם אילוץ: ${emp ? emp.name : "?"} — יום ${dayLabel}` };
      default:
        return { kind: "unfilled", text: "אזהרה לא ידועה" };
    }
  }

  function renderWarnings(schedule, state) {
    if (!schedule.warnings || !schedule.warnings.length) {
      return `<div class="warnings-card warnings-ok">אין אזהרות — הסידור מלא ותקין.</div>`;
    }
    const pills = schedule.warnings.map((w) => {
      const { kind, text } = warningLabel(w, state);
      return `<span class="warning-pill warning-pill-${kind}">${App.ui.escapeHtml(text)}</span>`;
    }).join("");
    return `<div class="warnings-card"><div class="warnings-title">אזהרות (${schedule.warnings.length})</div><div class="warnings-list">${pills}</div></div>`;
  }

  function buildSelectOptions(schedule, shift, station, currentEmpId, state) {
    const employees = App.activeEmployees(state);
    const qualified = employees.filter((e) => (e.qualifications[shift] || []).includes(station));
    const unqualified = employees.filter((e) => !(e.qualifications[shift] || []).includes(station));

    const opt = (e) => `<option value="${e.id}" ${e.id === currentEmpId ? "selected" : ""}>${App.ui.escapeHtml(e.name)}</option>`;

    return `
      <option value="" ${!currentEmpId ? "selected" : ""}>—</option>
      ${qualified.map(opt).join("")}
      ${unqualified.length ? `<optgroup label="לא מוסמך">${unqualified.map(opt).join("")}</optgroup>` : ""}
    `;
  }

  function cellMetaFor(schedule, day, shift, station) {
    return (schedule.cellMeta[day] && schedule.cellMeta[day][shift] && schedule.cellMeta[day][shift][station]) || {};
  }

  function renderGridRow(schedule, state, shift, station) {
    const label = App.stationLabel(station, shift);
    const cells = App.DAYS.map((d) => {
      const empId = schedule.assignments[d.id][shift][station];
      const meta = cellMetaFor(schedule, d.id, shift, station);
      const classes = ["grid-cell"];
      if (!empId) classes.push("cell-empty");
      if (meta.doubleShift) classes.push("cell-double");
      if (meta.source === "manual") classes.push("cell-manual");
      return `
        <div class="${classes.join(" ")}">
          <select data-day="${d.id}" data-shift="${shift}" data-station="${station}">
            ${buildSelectOptions(schedule, shift, station, empId, state)}
          </select>
        </div>`;
    }).join("");
    return `
      <div class="grid-row-label">${App.ui.escapeHtml(label)}</div>
      ${cells}
    `;
  }

  function renderGrid(schedule, state) {
    const dayHeaders = App.DAYS.map((d) => `<div class="grid-day-header">${App.ui.escapeHtml(d.label)}</div>`).join("");
    const morningRows = App.ROLES_BY_SHIFT.morning.map((station) => renderGridRow(schedule, state, "morning", station)).join("");
    const eveningRows = App.ROLES_BY_SHIFT.evening.map((station) => renderGridRow(schedule, state, "evening", station)).join("");
    return `
      <div class="schedule-grid-wrap">
        <div class="schedule-grid">
          <div class="grid-row-label grid-title-cell" dir="ltr">${App.ui.escapeHtml(App.dateUtils.formatWeekRange(schedule.weekStart))}</div>
          ${dayHeaders}
          ${morningRows}
          <div class="grid-divider-row"></div>
          ${eveningRows}
        </div>
      </div>
    `;
  }

  function renderEmptyWeek(root, state, weekStart) {
    root.innerHTML = `
      <div class="view-header">
        <h2>סידור עבודה</h2>
        <div class="toolbar-actions">
          <button class="btn btn-ghost" id="week-prev">‹ שבוע קודם</button>
          <button class="btn btn-ghost" id="week-next">שבוע הבא ›</button>
        </div>
      </div>
      <div class="week-range-preview">שבוע: <span dir="ltr">${App.ui.escapeHtml(App.dateUtils.formatWeekRange(weekStart))}</span></div>
      <div class="empty-state">
        אין עדיין סידור לשבוע הזה.
        <div style="margin-top:12px;"><button class="btn btn-primary" id="go-wizard">בניית סידור חדש</button></div>
      </div>
    `;
    root.querySelector("#week-prev").addEventListener("click", () => { viewedWeek = App.dateUtils.addDays(weekStart, -7); App.renderApp(); });
    root.querySelector("#week-next").addEventListener("click", () => { viewedWeek = App.dateUtils.addDays(weekStart, 7); App.renderApp(); });
    root.querySelector("#go-wizard").addEventListener("click", () => App.navigate("wizard"));
  }

  App.views.schedule = {
    setWeek(weekStartIso) {
      viewedWeek = weekStartIso;
    },
    render(root, state) {
      if (!viewedWeek) viewedWeek = state.activeWeekStart || App.dateUtils.nextWeekStart();
      state.activeWeekStart = viewedWeek;

      const schedule = state.weekSchedules[viewedWeek];
      if (!schedule) {
        renderEmptyWeek(root, state, viewedWeek);
        return;
      }

      root.innerHTML = `
        <div class="view-header">
          <h2>סידור עבודה</h2>
          <div class="toolbar-actions">
            <button class="btn btn-ghost" id="week-prev">‹ שבוע קודם</button>
            <button class="btn btn-ghost" id="week-next">שבוע הבא ›</button>
            <button class="btn btn-ghost" id="btn-print">🖨️ הדפסה</button>
            <button class="btn btn-ghost" id="btn-regenerate">↻ צור מחדש</button>
            <button class="btn btn-primary" id="btn-new">+ סידור חדש</button>
          </div>
        </div>
        ${renderWarnings(schedule, state)}
        ${renderGrid(schedule, state)}
      `;

      root.querySelector("#week-prev").addEventListener("click", () => { viewedWeek = App.dateUtils.addDays(viewedWeek, -7); App.renderApp(); });
      root.querySelector("#week-next").addEventListener("click", () => { viewedWeek = App.dateUtils.addDays(viewedWeek, 7); App.renderApp(); });
      root.querySelector("#btn-print").addEventListener("click", () => window.print());
      root.querySelector("#btn-new").addEventListener("click", () => App.navigate("wizard"));
      root.querySelector("#btn-regenerate").addEventListener("click", () => {
        App.ui.confirmModal("יצירה מחדש תדרוס את כל השיבוצים הידניים בשבוע זה. להמשיך?", () => {
          const employees = App.activeEmployees(state);
          const result = App.scheduler.generate(employees, schedule.weekStart, schedule.unavailability);
          schedule.assignments = result.assignments;
          schedule.cellMeta = result.cellMeta;
          schedule.warnings = result.warnings;
          schedule.status = "generated";
          schedule.generatedAt = new Date().toISOString();
          schedule.updatedAt = new Date().toISOString();
          App.persist();
          App.renderApp();
          App.ui.toast("הסידור נוצר מחדש");
        }, { title: "יצירה מחדש", confirmLabel: "יצירה מחדש" });
      });

      root.querySelectorAll(".schedule-grid select").forEach((select) => {
        select.addEventListener("change", () => {
          const day = select.dataset.day;
          const shift = select.dataset.shift;
          const station = select.dataset.station;
          const newEmpId = select.value || null;
          schedule.assignments[day][shift][station] = newEmpId;
          schedule.cellMeta[day] = schedule.cellMeta[day] || {};
          schedule.cellMeta[day][shift] = schedule.cellMeta[day][shift] || {};
          schedule.cellMeta[day][shift][station] = { source: "manual", doubleShift: false, note: "" };
          App.scheduler.recomputeWarnings(schedule, state.employees);
          // recomputeWarnings doesn't set per-cell doubleShift flags — derive them for styling.
          const doubleDayShift = {};
          schedule.warnings.filter((w) => w.type === "doubleShift").forEach((w) => {
            doubleDayShift[w.employeeId + "|" + w.day] = true;
          });
          App.DAYS.forEach((d) => {
            App.SHIFTS.forEach((s) => {
              App.ROLES_BY_SHIFT[s.id].forEach((st) => {
                const empId = schedule.assignments[d.id][s.id][st];
                if (empId && doubleDayShift[empId + "|" + d.id]) {
                  schedule.cellMeta[d.id][s.id][st] = schedule.cellMeta[d.id][s.id][st] || { source: "auto", note: "" };
                  schedule.cellMeta[d.id][s.id][st].doubleShift = true;
                }
              });
            });
          });
          schedule.status = "edited";
          schedule.updatedAt = new Date().toISOString();
          App.persist();
          App.renderApp();
        });
      });
    },
  };

})(window.App = window.App || {});
