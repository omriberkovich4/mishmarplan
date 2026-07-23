/* ============================================================
   Central application state, persistence and render loop.
   Plain global-namespace pattern (no build step / modules).
   ============================================================ */
(function (App) {
  "use strict";

  function defaultState() {
    return {
      employees: [],
      weekSchedules: {},   // weekStartIso -> WeekSchedule
      activeWeekStart: null,
      currentView: "schedule",
    };
  }

  const saved = App.storage.load();
  App.state = Object.assign(defaultState(), saved || {});
  App.state.employees = App.state.employees || [];
  App.state.weekSchedules = App.state.weekSchedules || {};

  App.persist = function () {
    const { currentView, ...toSave } = App.state;
    App.storage.save(toSave);
  };

  App.employeeById = function (state, id) {
    return state.employees.find((e) => e.id === id) || null;
  };

  App.activeEmployees = function (state) {
    return state.employees.filter((e) => e.active !== false);
  };

  App.sortedWeekStarts = function (state) {
    return Object.keys(state.weekSchedules).sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
  };

  // ---------------- Render loop ----------------
  App.views = App.views || {};

  App.navigate = function (viewName) {
    App.state.currentView = viewName;
    if (window.innerWidth <= 720) App.closeSideNav();
    App.renderApp();
    document.getElementById("view-root").scrollTop = 0;
  };

  App.closeSideNav = function () {
    document.getElementById("main-nav").classList.remove("open");
    document.getElementById("nav-scrim").classList.remove("open");
  };

  App.renderApp = function () {
    const view = App.state.currentView;
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === view);
    });

    const topbarWeek = document.getElementById("topbar-week");
    topbarWeek.dir = "ltr"; // the "26/7 - 1/8" range must not be bidi-reordered by the RTL page
    if (App.state.activeWeekStart) {
      topbarWeek.textContent = App.dateUtils.formatWeekRange(App.state.activeWeekStart);
    } else {
      topbarWeek.textContent = "";
    }

    const root = document.getElementById("view-root");
    root.innerHTML = "";
    const viewModule = App.views[view];
    if (viewModule && viewModule.render) {
      viewModule.render(root, App.state);
    }
  };

})(window.App = window.App || {});
