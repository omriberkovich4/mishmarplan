/* ============================================================
   New weekly schedule wizard: pick a week, interview each
   employee about that week's availability, then generate.
   Draft state lives module-locally until the final step, so
   cancelling mid-way leaves App.state untouched.
   ============================================================ */
(function (App) {
  "use strict";

  let draft = null; // { weekStart, employeeIds, step, unavailability, notes }

  function initDraft(state) {
    const employeeIds = App.activeEmployees(state).map((e) => e.id);
    const unavailability = {};
    employeeIds.forEach((id) => {
      const emp = App.employeeById(state, id);
      const daysOff = (emp.standingConstraints && emp.standingConstraints.daysOff) || [];
      unavailability[id] = {};
      App.DAYS.forEach((d) => {
        const locked = daysOff.includes(d.id);
        unavailability[id][d.id] = { morning: locked, evening: locked };
      });
    });
    return {
      weekStart: App.dateUtils.nextWeekStart(),
      employeeIds,
      step: 0, // 0 = week picker, 1..N = employee steps, N+1 = review
      unavailability,
      notes: {},
    };
  }

  function resetAndGoTo(view) {
    draft = null;
    App.navigate(view);
  }

  function renderWeekPicker(state) {
    const existing = state.weekSchedules[draft.weekStart];
    return `
      <div class="wizard-step">
        <h3>בחרו שבוע</h3>
        <label class="field">
          <span>תאריך כלשהו באותו שבוע (יעוגן ליום ראשון)</span>
          <input type="date" id="week-date" value="${draft.weekStart}" />
        </label>
        <div class="week-range-preview">שבוע: <span dir="ltr">${App.ui.escapeHtml(App.dateUtils.formatWeekRange(draft.weekStart))}</span></div>
        ${existing ? `<div class="warning-banner">כבר קיים סידור לשבוע הזה. המשך ייצור ראיון חדש ויחליף אותו לאחר "צור סידור".</div>` : ""}
        ${draft.employeeIds.length === 0 ? `<div class="warning-banner">אין עדיין עובדים פעילים ברשימה. אפשר להמשיך, אבל הסידור ייצא ריק לגמרי.</div>` : ""}
      </div>
    `;
  }

  function renderEmployeeStep(state, empId, indexInList, total) {
    const emp = App.employeeById(state, empId);
    const daysOff = (emp.standingConstraints && emp.standingConstraints.daysOff) || [];
    const rows = App.DAYS.map((d) => {
      const val = draft.unavailability[empId][d.id];
      const locked = daysOff.includes(d.id);
      return `
        <div class="avail-row">
          <span class="avail-day">${App.ui.escapeHtml(d.label)}${locked ? ' <span class="muted">(חופש קבוע)</span>' : ""}</span>
          <label class="checkbox-pill">
            <input type="checkbox" data-day="${d.id}" data-shift="morning" ${val.morning ? "checked" : ""} ${locked ? "disabled" : ""} />
            <span>לא זמין/ה בוקר</span>
          </label>
          <label class="checkbox-pill">
            <input type="checkbox" data-day="${d.id}" data-shift="evening" ${val.evening ? "checked" : ""} ${locked ? "disabled" : ""} />
            <span>לא זמין/ה ערב</span>
          </label>
        </div>`;
    }).join("");

    return `
      <div class="wizard-step">
        <div class="wizard-progress">עובד ${indexInList + 1} מתוך ${total}</div>
        <h3>${App.ui.escapeHtml(emp.name)} — זמינות השבוע</h3>
        <div class="avail-grid">${rows}</div>
        <label class="field">
          <span>הערה לשבוע זה (אופציונלי)</span>
          <textarea id="emp-note" rows="2">${App.ui.escapeHtml(draft.notes[empId] || "")}</textarea>
        </label>
      </div>
    `;
  }

  function renderReview(state) {
    const rows = draft.employeeIds.map((id) => {
      const emp = App.employeeById(state, id);
      const blocked = [];
      App.DAYS.forEach((d) => {
        const val = draft.unavailability[id][d.id];
        if (val.morning && val.evening) blocked.push(d.label);
        else if (val.morning) blocked.push(`${d.label} (בוקר)`);
        else if (val.evening) blocked.push(`${d.label} (ערב)`);
      });
      return `<div class="review-row"><strong>${App.ui.escapeHtml(emp.name)}</strong>: ${blocked.length ? App.ui.escapeHtml(blocked.join(", ")) : '<span class="muted">זמין/ה כל השבוע</span>'}</div>`;
    }).join("");

    return `
      <div class="wizard-step">
        <h3>סיכום לפני יצירה</h3>
        <div class="week-range-preview">שבוע: <span dir="ltr">${App.ui.escapeHtml(App.dateUtils.formatWeekRange(draft.weekStart))}</span></div>
        <div class="review-list">${rows || '<div class="muted">אין עובדים פעילים</div>'}</div>
        <p class="muted">האלגוריתם ישבץ לפי הכשרות והזמינות, יאזן עומס, ויפעיל משמרת כפולה רק כשאין ברירה — כל חריגה תסומן.</p>
      </div>
    `;
  }

  function renderStep(root, state) {
    const total = draft.employeeIds.length;
    const lastStep = total + 1;
    let bodyHtml;
    if (draft.step === 0) {
      bodyHtml = renderWeekPicker(state);
    } else if (draft.step >= 1 && draft.step <= total) {
      bodyHtml = renderEmployeeStep(state, draft.employeeIds[draft.step - 1], draft.step - 1, total);
    } else {
      bodyHtml = renderReview(state);
    }

    const isLast = draft.step === lastStep;
    root.innerHTML = `
      <div class="view-header">
        <h2>סידור עבודה חדש</h2>
        <button class="btn btn-ghost" id="wizard-cancel">ביטול</button>
      </div>
      <div class="card wizard-card">
        ${bodyHtml}
        <div class="wizard-actions">
          <button class="btn btn-ghost" id="wizard-back" ${draft.step === 0 ? "disabled" : ""}>חזרה</button>
          ${isLast
            ? `<button class="btn btn-primary" id="wizard-generate">צור סידור</button>`
            : `<button class="btn btn-primary" id="wizard-next">הבא</button>`}
        </div>
      </div>
    `;

    root.querySelector("#wizard-cancel").addEventListener("click", () => {
      App.ui.confirmModal("לבטל את יצירת הסידור? כל מה שהוזן במסך זה יימחק.", () => {
        resetAndGoTo("schedule");
      }, { title: "ביטול אשף", confirmLabel: "ביטול האשף" });
    });

    root.querySelector("#wizard-back").addEventListener("click", () => {
      if (draft.step > 0) {
        draft.step -= 1;
        renderStep(root, state);
      }
    });

    if (draft.step === 0) {
      const dateInput = root.querySelector("#week-date");
      dateInput.addEventListener("change", () => {
        draft.weekStart = App.dateUtils.weekStart(dateInput.value);
        renderStep(root, state);
      });
    }

    if (draft.step >= 1 && draft.step <= total) {
      const empId = draft.employeeIds[draft.step - 1];
      root.querySelectorAll(".avail-grid input[type=checkbox]").forEach((input) => {
        input.addEventListener("change", () => {
          const day = input.dataset.day;
          const shift = input.dataset.shift;
          draft.unavailability[empId][day][shift] = input.checked;
        });
      });
      root.querySelector("#emp-note").addEventListener("change", (e) => {
        draft.notes[empId] = e.target.value.trim();
      });
    }

    if (!isLast) {
      root.querySelector("#wizard-next").addEventListener("click", () => {
        draft.step += 1;
        renderStep(root, state);
      });
    } else {
      root.querySelector("#wizard-generate").addEventListener("click", () => {
        const employees = draft.employeeIds.map((id) => App.employeeById(state, id)).filter(Boolean);
        const result = App.scheduler.generate(employees, draft.weekStart, draft.unavailability);
        state.weekSchedules[draft.weekStart] = {
          weekStart: draft.weekStart,
          status: "generated",
          unavailability: draft.unavailability,
          interviewNotes: draft.notes,
          assignments: result.assignments,
          cellMeta: result.cellMeta,
          warnings: result.warnings,
          generatedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        state.activeWeekStart = draft.weekStart;
        App.persist();
        draft = null;
        App.ui.toast("הסידור נוצר בהצלחה");
        App.navigate("schedule");
      });
    }
  }

  App.views.wizard = {
    render(root, state) {
      if (!draft) draft = initDraft(state);
      renderStep(root, state);
    },
  };

})(window.App = window.App || {});
