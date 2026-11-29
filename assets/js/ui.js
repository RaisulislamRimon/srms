/* =========================================================
   NIYD SRMS — shared dashboard UI helpers
   ========================================================= */
(function () {
  "use strict";

  if (typeof Chart !== "undefined") {
    Chart.defaults.font.family = "'Inter', system-ui, sans-serif";
    Chart.defaults.font.size = 11;
    Chart.defaults.color = "#64748b";
    Chart.defaults.plugins.legend.labels.usePointStyle = true;
    Chart.defaults.plugins.legend.labels.boxWidth = 8;
    Chart.defaults.plugins.legend.labels.padding = 14;
    Chart.defaults.plugins.tooltip.backgroundColor = "#0f172a";
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 8;
    Chart.defaults.plugins.tooltip.titleFont = { weight: "600" };
  }

  function toast(message, type) {
    const container = document.getElementById("toastContainer");
    if (!container || typeof bootstrap === "undefined") return;
    const variants = {
      success: { icon: "bi-check-circle-fill", color: "#10b981" },
      danger: { icon: "bi-x-circle-fill", color: "#e11d48" },
      warning: { icon: "bi-exclamation-triangle-fill", color: "#d97706" },
      info: { icon: "bi-info-circle-fill", color: "#0891b2" }
    };
    const variant = variants[type] || variants.success;
    const el = document.createElement("div");
    el.className = "toast align-items-center border-0";
    el.setAttribute("role", "alert");
    el.setAttribute("aria-live", "assertive");
    el.setAttribute("aria-atomic", "true");
    el.innerHTML =
      '<div class="d-flex">' +
        '<div class="toast-body d-flex align-items-center gap-2">' +
          '<i class="bi ' + variant.icon + '" style="color:' + variant.color + '"></i>' +
          '<span>' + window.SRMS.esc(message) + "</span>" +
        "</div>" +
        '<button type="button" class="btn-close me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>' +
      "</div>";
    container.appendChild(el);
    const instance = new bootstrap.Toast(el, { delay: 3400 });
    instance.show();
    el.addEventListener("hidden.bs.toast", function () { el.remove(); });
  }

  function downloadCSV(filename, rows) {
    const csv = rows.map(function (row) {
      return row.map(function (cell) {
        return '"' + String(cell === undefined || cell === null ? "" : cell).replace(/"/g, '""') + '"';
      }).join(",");
    }).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 500);
  }

  function makeChart(canvasId, config) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === "undefined") return null;
    if (canvas._srmsChart) canvas._srmsChart.destroy();
    const chart = new Chart(canvas.getContext("2d"), config);
    canvas._srmsChart = chart;
    return chart;
  }

  function initLayout(options) {
    const opts = options || {};
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebarBackdrop");
    const toggle = document.getElementById("sidebarToggle");
    const titleEl = document.getElementById("pageTitle");
    const subtitleEl = document.getElementById("pageSubtitle");

    function closeSidebar() {
      if (sidebar) sidebar.classList.remove("open");
      if (backdrop) backdrop.classList.remove("show");
    }

    function showPane(id) {
      const panes = Array.prototype.slice.call(document.querySelectorAll(".pane"));
      if (!panes.some(function (p) { return p.id === id; })) return;
      panes.forEach(function (pane) { pane.hidden = pane.id !== id; });
      document.querySelectorAll("[data-pane]").forEach(function (link) {
        link.classList.toggle("active", link.getAttribute("data-pane") === id);
      });
      const active = document.querySelector('[data-pane="' + id + '"]');
      if (active && titleEl && active.dataset.title) titleEl.textContent = active.dataset.title;
      if (active && subtitleEl && active.dataset.subtitle) subtitleEl.textContent = active.dataset.subtitle;
      closeSidebar();
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (typeof opts.onPane === "function") opts.onPane(id);
    }

    if (toggle) {
      toggle.addEventListener("click", function () {
        if (!sidebar) return;
        const isOpen = sidebar.classList.toggle("open");
        if (backdrop) backdrop.classList.toggle("show", isOpen);
      });
    }
    if (backdrop) backdrop.addEventListener("click", closeSidebar);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeSidebar();
    });

    document.querySelectorAll("[data-pane]").forEach(function (link) {
      link.addEventListener("click", function (e) {
        e.preventDefault();
        showPane(link.getAttribute("data-pane"));
      });
    });

    document.querySelectorAll('[data-action="logout"]').forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        window.SRMS.clearSession();
        location.replace("login.html");
      });
    });

    return { showPane: showPane, closeSidebar: closeSidebar };
  }

  window.SRMSUI = {
    toast: toast,
    downloadCSV: downloadCSV,
    makeChart: makeChart,
    initLayout: initLayout
  };
})();
