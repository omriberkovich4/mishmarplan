/* ============================================================
   Weekly auto-assignment algorithm.
   Pure functions: no DOM access, no App.state mutation — callers
   (the wizard / schedule view) decide what to do with the result.
   ============================================================ */
(function (App) {
  "use strict";

  const scheduler = {};

  function buildEmptyGrid() {
    const grid = {};
    App.DAYS.forEach((d) => {
      grid[d.id] = {};
      App.SHIFTS.forEach((s) => {
        grid[d.id][s.id] = {};
        App.ROLES_BY_SHIFT[s.id].forEach((station) => {
          grid[d.id][s.id][station] = null;
        });
      });
    });
    return grid;
  }

  function buildEmptyMeta() {
    const meta = {};
    App.DAYS.forEach((d) => {
      meta[d.id] = {};
      App.SHIFTS.forEach((s) => {
        meta[d.id][s.id] = {};
      });
    });
    return meta;
  }

  /**
   * @param {Array} employees   full roster (inactive ones are ignored)
   * @param {string} weekStart  ISO Sunday date (kept for symmetry; not used in the math)
   * @param {Object} unavailability  { [employeeId]: { [dayId]: { morning, evening } } }
   */
  scheduler.generate = function (employees, weekStart, unavailability) {
    const active = employees.filter((e) => e.active !== false);
    unavailability = unavailability || {};

    const shiftCount = {};
    const workedDay = {};       // day-level: used to gate double-shifting (relaxed in passes 2/3)
    const workedDayShift = {};  // (day,shift)-level: a person can only be in one place per shift, ever
    const lastStationDay = {};
    active.forEach((e) => {
      shiftCount[e.id] = 0;
      workedDay[e.id] = new Set();
      workedDayShift[e.id] = new Set();
      lastStationDay[e.id] = {};
    });

    const assignments = buildEmptyGrid();
    const cellMeta = buildEmptyMeta();
    const warnings = [];

    let allSlots = [];
    App.DAYS.forEach((dayObj, dayIdx) => {
      App.SHIFTS.forEach((shiftObj) => {
        App.ROLES_BY_SHIFT[shiftObj.id].forEach((station) => {
          allSlots.push({ day: dayObj.id, dayIdx, shift: shiftObj.id, station });
        });
      });
    });

    function isQualified(emp, slot) {
      const q = emp.qualifications && emp.qualifications[slot.shift];
      return Array.isArray(q) && q.includes(slot.station);
    }

    function isUnavailable(emp, slot) {
      const daysOff = (emp.standingConstraints && emp.standingConstraints.daysOff) || [];
      if (daysOff.includes(slot.day)) return true;
      const weekly = unavailability[emp.id] && unavailability[emp.id][slot.day];
      return weekly ? !!weekly[slot.shift] : false;
    }

    function cap(emp) {
      const c = emp.standingConstraints && emp.standingConstraints.maxShiftsPerWeek;
      return c == null ? App.DEFAULT_MAX_SHIFTS_PER_WEEK : c;
    }

    function underCap(emp) {
      return shiftCount[emp.id] < cap(emp);
    }

    function eligiblePool(slot, opts) {
      const dayShiftKey = slot.day + "|" + slot.shift;
      return active.filter((emp) => {
        if (!isQualified(emp, slot)) return false;
        if (isUnavailable(emp, slot)) return false;
        // Hard, never relaxed: one person can't work two stations in the same shift at once.
        if (workedDayShift[emp.id].has(dayShiftKey)) return false;
        if (!opts.allowDoubleShift && workedDay[emp.id].has(slot.day)) return false;
        if (!opts.allowCapOverride && !underCap(emp)) return false;
        return true;
      });
    }

    function pickBest(pool, slot) {
      return pool.slice().sort((a, b) => {
        if (shiftCount[a.id] !== shiftCount[b.id]) return shiftCount[a.id] - shiftCount[b.id];
        const la = lastStationDay[a.id][slot.station];
        const lb = lastStationDay[b.id][slot.station];
        const la2 = la == null ? -Infinity : la;
        const lb2 = lb == null ? -Infinity : lb;
        if (la2 !== lb2) return la2 - lb2;
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      })[0];
    }

    function commit(slot, emp, meta) {
      assignments[slot.day][slot.shift][slot.station] = emp.id;
      cellMeta[slot.day][slot.shift][slot.station] = {
        source: "auto",
        doubleShift: !!(meta && meta.doubleShift),
        note: "",
      };
      shiftCount[emp.id] += 1;
      workedDay[emp.id].add(slot.day);
      workedDayShift[emp.id].add(slot.day + "|" + slot.shift);
      lastStationDay[emp.id][slot.station] = slot.dayIdx;
      if (meta && meta.doubleShift) {
        warnings.push({ type: "doubleShift", day: slot.day, shift: slot.shift, station: slot.station, employeeId: emp.id });
      }
      if (meta && meta.capExceeded) {
        warnings.push({ type: "capExceeded", employeeId: emp.id, day: slot.day, shift: slot.shift, station: slot.station });
      }
    }

    // ---- PASS 1: most-constrained-first, no double shifts, respect caps ----
    let remaining = allSlots;
    while (remaining.length) {
      let bestSlot = null;
      let bestPool = null;
      for (const slot of remaining) {
        const pool = eligiblePool(slot, { allowDoubleShift: false, allowCapOverride: false });
        if (pool.length === 0) continue;
        if (bestSlot === null || pool.length < bestPool.length) {
          bestSlot = slot;
          bestPool = pool;
          if (pool.length === 1) break;
        }
      }
      if (bestSlot === null) break;
      commit(bestSlot, pickBest(bestPool, bestSlot));
      remaining = remaining.filter((s) => s !== bestSlot);
    }

    // ---- PASS 2: allow double shifts as a last resort ----
    const afterPass2 = [];
    for (const slot of remaining) {
      const pool = eligiblePool(slot, { allowDoubleShift: true, allowCapOverride: false });
      if (pool.length === 0) {
        afterPass2.push(slot);
        continue;
      }
      const freshPool = pool.filter((e) => !workedDay[e.id].has(slot.day));
      const doublePool = pool.filter((e) => workedDay[e.id].has(slot.day));
      if (freshPool.length) {
        commit(slot, pickBest(freshPool, slot));
      } else {
        commit(slot, pickBest(doublePool, slot), { doubleShift: true });
      }
    }
    remaining = afterPass2;

    // ---- PASS 3: relax the soft weekly cap before giving up ----
    for (const slot of remaining) {
      const pool = eligiblePool(slot, { allowDoubleShift: true, allowCapOverride: true });
      if (pool.length === 0) {
        assignments[slot.day][slot.shift][slot.station] = null;
        warnings.push({ type: "unfilled", day: slot.day, shift: slot.shift, station: slot.station });
        continue;
      }
      const freshPool = pool.filter((e) => !workedDay[e.id].has(slot.day));
      const doublePool = pool.filter((e) => workedDay[e.id].has(slot.day));
      const emp = freshPool.length ? pickBest(freshPool, slot) : pickBest(doublePool, slot);
      commit(slot, emp, { doubleShift: !freshPool.length, capExceeded: !underCap(emp) });
    }

    return { assignments, cellMeta, warnings };
  };

  /**
   * Re-derive warnings from the current state of a schedule's `assignments`.
   * Used after manual edits so a hand-fix is never silently overwritten by a
   * full re-generation — only its warning list gets refreshed.
   */
  scheduler.recomputeWarnings = function (schedule, employees) {
    const empById = {};
    employees.forEach((e) => { empById[e.id] = e; });

    const warnings = [];
    const byEmpDay = {};

    App.DAYS.forEach((dayObj) => {
      const day = dayObj.id;
      App.SHIFTS.forEach((shiftObj) => {
        const shift = shiftObj.id;
        App.ROLES_BY_SHIFT[shift].forEach((station) => {
          const empId = schedule.assignments[day][shift][station];
          if (!empId) {
            warnings.push({ type: "unfilled", day, shift, station });
            return;
          }
          byEmpDay[empId] = byEmpDay[empId] || {};
          byEmpDay[empId][day] = byEmpDay[empId][day] || { morning: 0, evening: 0 };
          byEmpDay[empId][day][shift] += 1;

          const emp = empById[empId];
          if (emp) {
            const daysOff = (emp.standingConstraints && emp.standingConstraints.daysOff) || [];
            const weekly = schedule.unavailability && schedule.unavailability[empId] && schedule.unavailability[empId][day];
            const blocked = daysOff.includes(day) || (weekly && weekly[shift]);
            if (blocked) {
              warnings.push({ type: "manualConflict", day, shift, station, employeeId: empId });
            }
          }
        });
      });
    });

    Object.keys(byEmpDay).forEach((empId) => {
      Object.keys(byEmpDay[empId]).forEach((day) => {
        const counts = byEmpDay[empId][day];
        // Same shift twice is a physically-impossible manual mistake (two stations at once);
        // one-of-each is a legitimate (flagged) double shift.
        if (counts.morning > 1 || counts.evening > 1) {
          warnings.push({ type: "doubleBooked", day, employeeId: empId });
        } else if (counts.morning >= 1 && counts.evening >= 1) {
          warnings.push({ type: "doubleShift", day, employeeId: empId });
        }
      });
    });

    schedule.warnings = warnings;
    return warnings;
  };

  App.scheduler = scheduler;

})(window.App = window.App || {});
