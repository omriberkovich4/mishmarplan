/* ============================================================
   Employee roster: list + add/edit/soft-delete.
   ============================================================ */
(function (App) {
  "use strict";

  function qualificationChips(emp) {
    const parts = [];
    App.SHIFTS.forEach((shiftObj) => {
      const list = (emp.qualifications && emp.qualifications[shiftObj.id]) || [];
      if (!list.length) return;
      const labels = list.map((stationId) => App.stationLabel(stationId, shiftObj.id));
      parts.push(`<span class="chip chip-shift">${App.ui.escapeHtml(shiftObj.label)}: ${labels.map(App.ui.escapeHtml).join(", ")}</span>`);
    });
    return parts.join("") || `<span class="muted">אין עמדות מוגדרות</span>`;
  }

  function employeeCard(emp) {
    const daysOff = (emp.standingConstraints && emp.standingConstraints.daysOff) || [];
    const dayLabels = daysOff.map((id) => (App.DAYS.find((d) => d.id === id) || {}).label).filter(Boolean);
    return `
      <div class="card employee-card ${emp.active === false ? "is-inactive" : ""}" data-id="${emp.id}">
        <div class="employee-card-head">
          <div class="employee-name">
            ${App.ui.escapeHtml(emp.name)}
            ${emp.isChef ? '<span class="badge badge-chef">שף</span>' : ""}
            ${emp.active === false ? '<span class="badge badge-inactive">לא פעיל</span>' : ""}
          </div>
          <div class="employee-actions">
            <button class="icon-btn" data-action="edit" title="עריכה">✏️</button>
            ${emp.active !== false ? '<button class="icon-btn" data-action="delete" title="הסרה">🗑️</button>' : '<button class="icon-btn" data-action="restore" title="שחזור">↩️</button>'}
          </div>
        </div>
        <div class="employee-chips">${qualificationChips(emp)}</div>
        ${dayLabels.length ? `<div class="employee-dayoff">חופש קבוע: ${dayLabels.map(App.ui.escapeHtml).join(", ")}</div>` : ""}
        ${(emp.standingConstraints && emp.standingConstraints.notes) ? `<div class="employee-notes">${App.ui.escapeHtml(emp.standingConstraints.notes)}</div>` : ""}
      </div>`;
  }

  function stationCheckboxGrid(shiftId, checkedIds, namePrefix) {
    return App.STATIONS.filter((s) => s.shifts.includes(shiftId)).map((s) => {
      const checked = checkedIds.includes(s.id) ? "checked" : "";
      return `
        <label class="checkbox-pill">
          <input type="checkbox" name="${namePrefix}" value="${s.id}" ${checked} />
          <span>${App.ui.escapeHtml(App.stationLabel(s.id, shiftId))}</span>
        </label>`;
    }).join("");
  }

  function dayToggleChips(checkedIds, name) {
    return App.DAYS.map((d) => {
      const checked = checkedIds.includes(d.id) ? "checked" : "";
      return `
        <label class="checkbox-pill">
          <input type="checkbox" name="${name}" value="${d.id}" ${checked} />
          <span>${App.ui.escapeHtml(d.label)}</span>
        </label>`;
    }).join("");
  }

  function openEmployeeModal(state, existing) {
    const emp = existing || {
      id: "emp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      name: "",
      isChef: false,
      active: true,
      qualifications: { morning: [], evening: [] },
      standingConstraints: { daysOff: [], maxShiftsPerWeek: null, notes: "" },
    };

    App.ui.openModal(`
      <div class="modal-header"><h3>${existing ? "עריכת עובד" : "עובד חדש"}</h3></div>
      <div class="modal-body">
        <form id="employee-form">
          <label class="field">
            <span>שם</span>
            <input type="text" id="f-name" value="${App.ui.escapeHtml(emp.name)}" required />
          </label>
          <label class="checkbox-pill checkbox-pill-inline">
            <input type="checkbox" id="f-is-chef" ${emp.isChef ? "checked" : ""} />
            <span>זה השף (מוצב לעמדות גם כן)</span>
          </label>

          <div class="field-group">
            <span class="field-label">עמדות בוקר</span>
            <div class="chip-grid">${stationCheckboxGrid("morning", emp.qualifications.morning || [], "q-morning")}</div>
          </div>
          <div class="field-group">
            <span class="field-label">עמדות ערב</span>
            <div class="chip-grid">${stationCheckboxGrid("evening", emp.qualifications.evening || [], "q-evening")}</div>
          </div>

          <div class="field-group">
            <span class="field-label">ימי חופש קבועים</span>
            <div class="chip-grid">${dayToggleChips(emp.standingConstraints.daysOff || [], "daysoff")}</div>
          </div>

          <label class="field">
            <span>מקסימום משמרות בשבוע (ריק = ברירת מחדל ${App.DEFAULT_MAX_SHIFTS_PER_WEEK})</span>
            <input type="number" id="f-max-shifts" min="0" max="14" value="${emp.standingConstraints.maxShiftsPerWeek == null ? "" : emp.standingConstraints.maxShiftsPerWeek}" />
          </label>

          <label class="field">
            <span>הערות / מגבלות נוספות</span>
            <textarea id="f-notes" rows="2">${App.ui.escapeHtml(emp.standingConstraints.notes || "")}</textarea>
          </label>
        </form>
      </div>
      <div class="modal-actions">
        <button class="btn btn-ghost" id="employee-cancel">ביטול</button>
        <button class="btn btn-primary" id="employee-save">שמירה</button>
      </div>
    `, (panel) => {
      panel.querySelector("#employee-cancel").addEventListener("click", App.ui.closeModal);
      panel.querySelector("#employee-save").addEventListener("click", () => {
        const name = panel.querySelector("#f-name").value.trim();
        if (!name) {
          App.ui.toast("יש להזין שם", "error");
          return;
        }
        emp.name = name;
        emp.isChef = panel.querySelector("#f-is-chef").checked;
        emp.qualifications = {
          morning: Array.from(panel.querySelectorAll('input[name="q-morning"]:checked')).map((i) => i.value),
          evening: Array.from(panel.querySelectorAll('input[name="q-evening"]:checked')).map((i) => i.value),
        };
        const maxRaw = panel.querySelector("#f-max-shifts").value;
        emp.standingConstraints = {
          daysOff: Array.from(panel.querySelectorAll('input[name="daysoff"]:checked')).map((i) => i.value),
          maxShiftsPerWeek: maxRaw === "" ? null : Number(maxRaw),
          notes: panel.querySelector("#f-notes").value.trim(),
        };
        const now = new Date().toISOString();
        emp.updatedAt = now;
        if (!existing) {
          emp.createdAt = now;
          state.employees.push(emp);
        }
        App.persist();
        App.ui.closeModal();
        App.ui.toast("העובד נשמר");
        App.renderApp();
      });
    });
  }

  App.views.roster = {
    render(root, state) {
      const employees = state.employees.slice().sort((a, b) => {
        if ((a.active === false) !== (b.active === false)) return a.active === false ? 1 : -1;
        return a.name.localeCompare(b.name, "he");
      });

      root.innerHTML = `
        <div class="view-header">
          <h2>עובדים</h2>
          <button class="btn btn-primary" id="add-employee">+ הוסף עובד</button>
        </div>
        ${employees.length ? `<div class="card-list">${employees.map(employeeCard).join("")}</div>`
          : `<div class="empty-state">עדיין אין עובדים. הוסיפו את הצוות כדי להתחיל לבנות סידורים.</div>`}
      `;

      root.querySelector("#add-employee").addEventListener("click", () => openEmployeeModal(state, null));

      root.querySelectorAll(".employee-card").forEach((card) => {
        const id = card.dataset.id;
        const emp = App.employeeById(state, id);
        const editBtn = card.querySelector('[data-action="edit"]');
        if (editBtn) editBtn.addEventListener("click", () => openEmployeeModal(state, emp));

        const deleteBtn = card.querySelector('[data-action="delete"]');
        if (deleteBtn) {
          deleteBtn.addEventListener("click", () => {
            App.ui.confirmModal(`להסיר את ${emp.name} מרשימת העובדים הפעילים?`, () => {
              emp.active = false;
              App.persist();
              App.renderApp();
              App.ui.toast("העובד סומן כלא פעיל");
            }, { title: "הסרת עובד", confirmLabel: "הסרה" });
          });
        }

        const restoreBtn = card.querySelector('[data-action="restore"]');
        if (restoreBtn) {
          restoreBtn.addEventListener("click", () => {
            emp.active = true;
            App.persist();
            App.renderApp();
            App.ui.toast("העובד שוחזר");
          });
        }
      });
    },
  };

})(window.App = window.App || {});
