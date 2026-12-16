import { initEntryAuthUI } from "./UI/login.ui.js";
import { initTenantReportView } from "./UI/report.ui.js";
import { initAdminDashboard } from "./UI/adminDashboard.ui.js";

document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("tenantLoginForm")) {
    initEntryAuthUI();
  }

  if (document.getElementById("reportForm")) {
    initTenantReportView();
  }

  if (document.getElementById("ticketsContainer")) {
    initAdminDashboard();
  }
});
