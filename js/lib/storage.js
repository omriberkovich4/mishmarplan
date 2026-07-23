/* ============================================================
   localStorage persistence helpers
   ============================================================ */
(function (App) {
  "use strict";

  const KEY = "mishmarplan.v1";

  App.storage = {
    load() {
      try {
        const raw = localStorage.getItem(KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        console.warn("MishmarPlan: failed to load saved data", e);
        return null;
      }
    },
    save(data) {
      try {
        localStorage.setItem(KEY, JSON.stringify(data));
      } catch (e) {
        console.warn("MishmarPlan: failed to save data", e);
      }
    },
    clear() {
      localStorage.removeItem(KEY);
    },
  };

})(window.App = window.App || {});
