/* ============================================================
   Small shared UI helpers: escaping, modals, toasts.
   ============================================================ */
(function (App) {
  "use strict";

  const ui = {};

  ui.escapeHtml = function (str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  let escKeyHandler = null;

  ui.closeModal = function () {
    const root = document.getElementById("modal-root");
    root.innerHTML = "";
    if (escKeyHandler) {
      document.removeEventListener("keydown", escKeyHandler);
      escKeyHandler = null;
    }
  };

  // innerHtml: string content of the modal panel.
  // onMount(panelEl): called after the panel is in the DOM, to wire listeners.
  ui.openModal = function (innerHtml, onMount) {
    const root = document.getElementById("modal-root");
    root.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal-panel" id="modal-panel" role="dialog" aria-modal="true">
          ${innerHtml}
        </div>
      </div>`;

    const backdrop = document.getElementById("modal-backdrop");
    const panel = document.getElementById("modal-panel");
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) ui.closeModal();
    });
    panel.addEventListener("click", (e) => e.stopPropagation());

    escKeyHandler = (e) => {
      if (e.key === "Escape") ui.closeModal();
    };
    document.addEventListener("keydown", escKeyHandler);

    if (onMount) onMount(panel);
  };

  ui.confirmModal = function (message, onConfirm, opts) {
    opts = opts || {};
    const confirmLabel = opts.confirmLabel || "אישור";
    const cancelLabel = opts.cancelLabel || "ביטול";
    ui.openModal(`
      <div class="modal-header"><h3>${ui.escapeHtml(opts.title || "אישור פעולה")}</h3></div>
      <div class="modal-body"><p>${ui.escapeHtml(message)}</p></div>
      <div class="modal-actions">
        <button class="btn btn-ghost" id="confirm-cancel">${ui.escapeHtml(cancelLabel)}</button>
        <button class="btn btn-danger" id="confirm-ok">${ui.escapeHtml(confirmLabel)}</button>
      </div>
    `, (panel) => {
      panel.querySelector("#confirm-cancel").addEventListener("click", ui.closeModal);
      panel.querySelector("#confirm-ok").addEventListener("click", () => {
        ui.closeModal();
        onConfirm();
      });
    });
  };

  ui.toast = function (message, kind) {
    const root = document.getElementById("toast-root");
    const el = document.createElement("div");
    el.className = `toast ${kind ? "toast-" + kind : ""}`;
    el.textContent = message;
    root.appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.remove(), 250);
    }, 2600);
  };

  App.ui = ui;

})(window.App = window.App || {});
