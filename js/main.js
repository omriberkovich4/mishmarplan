/* ============================================================
   Bootstrap: nav wiring + initial render.
   ============================================================ */
(function (App) {
  "use strict";

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => App.navigate(btn.dataset.view));
    });

    const menuToggle = document.getElementById("menu-toggle");
    const mainNav = document.getElementById("main-nav");
    const scrim = document.getElementById("nav-scrim");

    menuToggle.addEventListener("click", () => {
      mainNav.classList.toggle("open");
      scrim.classList.toggle("open");
    });
    scrim.addEventListener("click", () => App.closeSideNav());

    App.renderApp();
  });

})(window.App = window.App || {});
