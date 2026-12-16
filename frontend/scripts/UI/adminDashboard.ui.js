import { requireRole, clearCurrentUser } from "../state/session.js";
import {
  fetchAdminReports,
  updateReportStatus,
  deleteResolvedReport,
} from "../api/reports.api.js";

function getCategoryIconClass(category) {
  switch (category) {
    case "Plumbing":
      return "bi-droplet-fill text-primary";
    case "Electrical":
      return "bi-lightning-fill text-warning";
    case "Structural/Doors":
      return "bi-door-closed-fill text-secondary";
    case "Appliances":
      return "bi-plug-fill text-info";
    case "Security/Gate":
      return "bi-shield-lock-fill text-danger";
    default:
      return "bi-tools text-dark";
  }
}

function getUrgencyClass(urgency) {
  switch (urgency) {
    case "Urgent":
      return "ut-status-badge ut-urgency-urgent";
    case "Medium":
      return "ut-status-badge ut-urgency-medium";
    default:
      return "ut-status-badge ut-urgency-low";
  }
}

function getStatusSelectClass(status) {
  switch (status) {
    case "Resolved":
      return "form-select form-select-sm fw-semibold text-success border-success-subtle bg-success-subtle";
    case "In Progress":
      return "form-select form-select-sm fw-semibold text-primary border-primary-subtle bg-primary-subtle";
    default:
      return "form-select form-select-sm fw-semibold text-warning-emphasis border-warning-subtle bg-warning-subtle";
  }
}

function isSafeImageDataUrl(value) {
  return (
    typeof value === "string" &&
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value)
  );
}

export const initAdminDashboard = () => {
  const user = requireRole("admin");
  if (!user) return;

  const healthTotal = document.getElementById("healthTotal");
  const healthPending = document.getElementById("healthPending");
  const healthInProgress = document.getElementById("healthInProgress");
  const healthResolved = document.getElementById("healthResolved");
  const kpiLabelTotal = document.getElementById("kpiLabelTotal");
  const kpiLabelPending = document.getElementById("kpiLabelPending");

  const tabMaintenanceBtn = document.getElementById("tabMaintenanceBtn");
  const tabSuggestionsBtn = document.getElementById("tabSuggestionsBtn");
  const maintenanceTabCount = document.getElementById("maintenanceTabCount");
  const suggestionsTabCount = document.getElementById("suggestionsTabCount");

  const unitFilterSelect = document.getElementById("unitFilterSelect");
  const statusFilterSelect = document.getElementById("statusFilterSelect");
  const refreshBtn = document.getElementById("refreshBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const ticketsContainer = document.getElementById("ticketsContainer");
  const adminAlert = document.getElementById("adminDashAlert");
  const adminAlertText = document.getElementById("adminDashAlertText");

  const detailModalEl = document.getElementById("viewRequestModal");
  const detailModal = detailModalEl
    ? new bootstrap.Modal(detailModalEl)
    : null;
  const shareButton = document.getElementById("shareButton");

  const confirmDeleteModalEl = document.getElementById("confirmDeleteModal");
  const confirmDeleteModal = confirmDeleteModalEl
    ? new bootstrap.Modal(confirmDeleteModalEl)
    : null;
  const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");
  const deleteTargetTicketId = document.getElementById("deleteTargetTicketId");

  const generatePrintBtn = document.getElementById("finalGenerateBtn");
  const reportMonthSelect = document.getElementById("reportMonthSelect");

  let activeReportType = "maintenance";
  let currentReports = [];
  let activeDetailReport = null;
  let pendingDeleteId = null;

  const updateTypeTabsUI = () => {
    const isSuggestions = activeReportType === "suggestion";
    if (tabMaintenanceBtn) {
      tabMaintenanceBtn.classList.toggle("active", !isSuggestions);
      tabMaintenanceBtn.setAttribute("aria-selected", String(!isSuggestions));
    }
    if (tabSuggestionsBtn) {
      tabSuggestionsBtn.classList.toggle("active", isSuggestions);
      tabSuggestionsBtn.setAttribute("aria-selected", String(isSuggestions));
    }
    if (kpiLabelTotal) {
      kpiLabelTotal.textContent = isSuggestions
        ? "Total Suggestions"
        : "Total Reports";
    }
    if (kpiLabelPending) {
      kpiLabelPending.textContent = isSuggestions
        ? "Pending Review"
        : "Pending";
    }
  };

  const showBannerError = (msg) => {
    if (!adminAlert || !adminAlertText) return;
    if (!msg) {
      adminAlert.classList.add("d-none");
      adminAlertText.textContent = "";
    } else {
      adminAlertText.textContent = msg;
      adminAlert.classList.remove("d-none");
    }
  };

  const updateSummaryCards = (summary, typeCounts) => {
    if (healthTotal) healthTotal.textContent = String(summary?.total ?? 0);
    if (healthPending)
      healthPending.textContent = String(summary?.pending ?? 0);
    if (healthInProgress)
      healthInProgress.textContent = String(summary?.inProgress ?? 0);
    if (healthResolved)
      healthResolved.textContent = String(summary?.resolved ?? 0);
    if (maintenanceTabCount && typeCounts) {
      maintenanceTabCount.textContent = String(typeCounts.maintenance ?? 0);
    }
    if (suggestionsTabCount && typeCounts) {
      suggestionsTabCount.textContent = String(typeCounts.suggestion ?? 0);
    }
  };

  const openTicketDetail = (report) => {
    activeDetailReport = report;
    const isSuggestion = report.reportType === "suggestion";
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setText("modalUnitBadge", report.unit);
    setText("modalRequestId", report.reportId);
    setText(
      "modalDate",
      report.dateSubmitted
        ? new Date(report.dateSubmitted).toLocaleString()
        : ""
    );
    setText(
      "modalCategory",
      isSuggestion ? "Tenant Suggestion" : report.category
    );
    setText("modalDescription", report.description);

    const urgEl = document.getElementById("modalUrgency");
    if (urgEl) {
      urgEl.classList.toggle("d-none", isSuggestion);
      if (!isSuggestion) {
        urgEl.className = getUrgencyClass(report.urgency);
        urgEl.textContent = report.urgency;
      }
    }

    const statusEl = document.getElementById("modalStatus");
    if (statusEl) {
      statusEl.className =
        report.status === "Resolved"
          ? "ut-status-badge ut-status-resolved"
          : report.status === "In Progress"
          ? "ut-status-badge ut-status-progress"
          : "ut-status-badge ut-status-pending";
      statusEl.textContent = report.status;
    }

    const photoWrap = document.getElementById("modalPhotoWrapper");
    const photoImg = document.getElementById("modalPhotoImg");
    if (photoWrap && photoImg) {
      if (isSafeImageDataUrl(report.photoData)) {
        photoImg.src = report.photoData;
        photoWrap.classList.remove("d-none");
      } else {
        photoImg.src = "";
        photoWrap.classList.add("d-none");
      }
    }

    if (detailModal) detailModal.show();
  };

  const renderTickets = (reports) => {
    if (!ticketsContainer) return;
    ticketsContainer.innerHTML = "";

    if (!reports || reports.length === 0) {
      const emptyCard = document.createElement("div");
      emptyCard.className = "ut-card p-5 text-center text-muted";
      const icon = document.createElement("i");
      icon.className =
        activeReportType === "suggestion"
          ? "bi bi-lightbulb fs-2 d-block mb-2 text-primary opacity-50"
          : "bi bi-inbox fs-2 d-block mb-2 text-primary opacity-50";
      const text = document.createElement("p");
      text.className = "mb-0 small";
      text.textContent =
        activeReportType === "suggestion"
          ? "No tenant suggestions match the current filters."
          : "No maintenance requests match the current filters.";
      emptyCard.append(icon, text);
      ticketsContainer.appendChild(emptyCard);
      return;
    }

    const list = document.createElement("div");
    list.className = "d-flex flex-column gap-3";

    reports.forEach((report) => {
      const isSuggestion = report.reportType === "suggestion";
      const card = document.createElement("div");
      card.className = "ut-ticket-card p-3 p-md-4";

      const topRow = document.createElement("div");
      topRow.className =
        "d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2";

      const leftBadges = document.createElement("div");
      leftBadges.className = "d-flex align-items-center gap-2 flex-wrap";

      const unitBadge = document.createElement("span");
      unitBadge.className = "ut-unit-badge";
      unitBadge.textContent = report.unit;

      const catWrap = document.createElement("span");
      catWrap.className =
        "small fw-bold text-dark d-inline-flex align-items-center gap-1";
      const catIcon = document.createElement("i");
      catIcon.className = isSuggestion
        ? "bi bi-lightbulb text-primary"
        : `bi ${getCategoryIconClass(report.category)}`;
      const catText = document.createElement("span");
      catText.textContent = isSuggestion ? "Suggestion" : report.category;
      catWrap.append(catIcon, catText);

      leftBadges.append(unitBadge, catWrap);

      if (!isSuggestion) {
        const urgencyBadge = document.createElement("span");
        urgencyBadge.className = getUrgencyClass(report.urgency);
        urgencyBadge.textContent = report.urgency;
        leftBadges.appendChild(urgencyBadge);
      }

      const rightMeta = document.createElement("div");
      rightMeta.className = "d-flex align-items-center gap-2";

      const idBadge = document.createElement("span");
      idBadge.className = "ut-mono text-muted small";
      idBadge.textContent = report.reportId;

      const dateText = document.createElement("span");
      dateText.className = "text-muted small ut-tabular";
      dateText.textContent = report.dateSubmitted
        ? new Date(report.dateSubmitted).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          })
        : "";

      rightMeta.append(idBadge, dateText);
      topRow.append(leftBadges, rightMeta);

      // Description + optional thumbnail
      const bodyRow = document.createElement("div");
      bodyRow.className =
        "d-flex align-items-start justify-content-between gap-3 mb-3";

      const descP = document.createElement("p");
      descP.className = "mb-0 small text-secondary flex-grow-1";
      descP.style.lineHeight = "1.55";
      descP.textContent = report.description;
      bodyRow.appendChild(descP);

      if (isSafeImageDataUrl(report.photoData)) {
        const thumb = document.createElement("img");
        thumb.src = report.photoData;
        thumb.alt = "Ticket attachment";
        thumb.className = "ut-photo-thumb flex-shrink-0";
        thumb.addEventListener("click", () => openTicketDetail(report));
        bodyRow.appendChild(thumb);
      }

      // Controls Row: View, Status Dropdown, Delete if Resolved
      const controlsRow = document.createElement("div");
      controlsRow.className =
        "d-flex flex-wrap align-items-center justify-content-between gap-2 pt-2 border-top";

      const viewBtn = document.createElement("button");
      viewBtn.type = "button";
      viewBtn.className =
        "btn btn-outline-primary btn-sm rounded-pill px-3";
      viewBtn.textContent = "View Details";
      viewBtn.addEventListener("click", () => openTicketDetail(report));

      const rightControls = document.createElement("div");
      rightControls.className =
        "d-flex align-items-center gap-2 flex-wrap justify-content-end";

      const statusSelect = document.createElement("select");
      statusSelect.className = getStatusSelectClass(report.status);
      statusSelect.style.width = "auto";
      statusSelect.style.minWidth = "136px";
      statusSelect.setAttribute(
        "aria-label",
        `Status for ticket ${report.reportId}`
      );
      ["Pending", "In Progress", "Resolved"].forEach((st) => {
        const opt = document.createElement("option");
        opt.value = st;
        opt.textContent = st;
        if (st === report.status) opt.selected = true;
        statusSelect.appendChild(opt);
      });

      statusSelect.addEventListener("change", async () => {
        const nextStatus = statusSelect.value;
        statusSelect.disabled = true;
        showBannerError("");
        try {
          await updateReportStatus(report.reportId, nextStatus);
          await loadDashboardData();
        } catch (err) {
          showBannerError(err.message);
          statusSelect.value = report.status;
          statusSelect.disabled = false;
        }
      });

      rightControls.appendChild(statusSelect);

      if (report.status === "Resolved") {
        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className =
          "btn btn-outline-danger btn-sm rounded-pill px-3";
        deleteBtn.title = "Remove resolved ticket";
        const trashIcon = document.createElement("i");
        trashIcon.className = "bi bi-trash3 me-1";
        const btnLabel = document.createElement("span");
        btnLabel.textContent = "Remove";
        deleteBtn.append(trashIcon, btnLabel);

        deleteBtn.addEventListener("click", () => {
          pendingDeleteId = report.reportId;
          if (deleteTargetTicketId) {
            deleteTargetTicketId.textContent = report.reportId;
          }
          if (confirmDeleteModal) confirmDeleteModal.show();
        });
        rightControls.appendChild(deleteBtn);
      }

      controlsRow.append(viewBtn, rightControls);
      card.append(topRow, bodyRow, controlsRow);
      list.appendChild(card);
    });

    ticketsContainer.appendChild(list);
  };

  const loadDashboardData = async () => {
    showBannerError("");
    const unit = unitFilterSelect ? unitFilterSelect.value : "All";
    const status = statusFilterSelect ? statusFilterSelect.value : "All";

    try {
      const data = await fetchAdminReports({
        unit,
        status,
        type: activeReportType,
      });
      currentReports = Array.isArray(data.reports) ? data.reports : [];
      updateSummaryCards(data.summary, data.typeCounts);
      renderTickets(currentReports);
    } catch (err) {
      showBannerError(err.message || "Failed to load tickets.");
    }
  };

  if (tabMaintenanceBtn) {
    tabMaintenanceBtn.addEventListener("click", () => {
      if (activeReportType === "maintenance") return;
      activeReportType = "maintenance";
      updateTypeTabsUI();
      loadDashboardData();
    });
  }

  if (tabSuggestionsBtn) {
    tabSuggestionsBtn.addEventListener("click", () => {
      if (activeReportType === "suggestion") return;
      activeReportType = "suggestion";
      updateTypeTabsUI();
      loadDashboardData();
    });
  }

  if (unitFilterSelect) {
    unitFilterSelect.addEventListener("change", loadDashboardData);
  }
  if (statusFilterSelect) {
    statusFilterSelect.addEventListener("change", loadDashboardData);
  }
  if (refreshBtn) {
    refreshBtn.addEventListener("click", loadDashboardData);
  }
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      clearCurrentUser();
      window.location.href = "/index.html";
    });
  }

  if (confirmDeleteBtn) {
    confirmDeleteBtn.addEventListener("click", async () => {
      if (!pendingDeleteId) return;
      confirmDeleteBtn.disabled = true;
      try {
        await deleteResolvedReport(pendingDeleteId);
        pendingDeleteId = null;
        if (confirmDeleteModal) confirmDeleteModal.hide();
        await loadDashboardData();
      } catch (err) {
        showBannerError(err.message);
      } finally {
        confirmDeleteBtn.disabled = false;
      }
    });
  }

  if (shareButton) {
    shareButton.addEventListener("click", async () => {
      if (!activeDetailReport) return;
      const isSuggestion = activeDetailReport.reportType === "suggestion";
      const text = isSuggestion
        ? [
            `UnitTrack Suggestion: ${activeDetailReport.reportId}`,
            `Unit: ${activeDetailReport.unit}`,
            `Status: ${activeDetailReport.status}`,
            `Suggestion: ${activeDetailReport.description}`,
          ].join("\n")
        : [
            `UnitTrack Ticket: ${activeDetailReport.reportId}`,
            `Unit: ${activeDetailReport.unit}`,
            `Category: ${activeDetailReport.category}`,
            `Urgency: ${activeDetailReport.urgency}`,
            `Status: ${activeDetailReport.status}`,
            `Details: ${activeDetailReport.description}`,
          ].join("\n");

      if (navigator.share) {
        try {
          await navigator.share({
            title: isSuggestion ? "Tenant Suggestion" : "Maintenance Ticket",
            text,
          });
          return;
        } catch {
          // Fallback to clipboard
        }
      }
      try {
        await navigator.clipboard.writeText(text);
        shareButton.textContent = "Copied Summary";
        setTimeout(() => {
          shareButton.innerHTML = '<i class="bi bi-share me-1"></i> Share';
        }, 1800);
      } catch {
        // Clipboard unavailable
      }
    });
  }

  if (generatePrintBtn && reportMonthSelect) {
    generatePrintBtn.addEventListener("click", async () => {
      try {
        const allData = await fetchAdminReports({
          unit: "All",
          status: "All",
          type: activeReportType,
        });
        const reports = Array.isArray(allData.reports) ? allData.reports : [];
        const selectedMonth = reportMonthSelect.value;

        const filtered =
          selectedMonth === "ALL"
            ? reports
            : reports.filter((r) => {
                if (!r.dateSubmitted) return false;
                const m = String(new Date(r.dateSubmitted).getMonth() + 1).padStart(
                  2,
                  "0"
                );
                return m === selectedMonth;
              });

        const printSubtitleEl = document.getElementById("printReportSubtitle");
        if (printSubtitleEl) {
          printSubtitleEl.textContent =
            activeReportType === "suggestion"
              ? "Tenant Suggestions Summary"
              : "Property Maintenance Summary";
        }

        const printMonthEl = document.getElementById("printReportMonth");
        if (printMonthEl) {
          printMonthEl.textContent = `Period: ${
            reportMonthSelect.selectedOptions[0]?.text || selectedMonth
          }`;
        }

        const totalCount = document.getElementById("printTotalCount");
        const pendingCount = document.getElementById("printPendingCount");
        const resolvedCount = document.getElementById("printResolvedCount");
        if (totalCount) totalCount.textContent = String(filtered.length);
        if (pendingCount)
          pendingCount.textContent = String(
            filtered.filter((r) => r.status !== "Resolved").length
          );
        if (resolvedCount)
          resolvedCount.textContent = String(
            filtered.filter((r) => r.status === "Resolved").length
          );

        const printTableBody = document.getElementById("printTableBody");
        if (printTableBody) {
          printTableBody.innerHTML = "";
          filtered.forEach((item) => {
            const tr = document.createElement("tr");
            tr.style.borderBottom = "1px solid #e2e8f0";

            const tdDate = document.createElement("td");
            tdDate.style.padding = "10px";
            tdDate.textContent = item.dateSubmitted
              ? new Date(item.dateSubmitted).toLocaleDateString()
              : "";

            const tdUnit = document.createElement("td");
            tdUnit.style.padding = "10px";
            tdUnit.style.fontWeight = "600";
            tdUnit.textContent = item.unit;

            const tdCat = document.createElement("td");
            tdCat.style.padding = "10px";
            tdCat.textContent =
              item.reportType === "suggestion"
                ? "Suggestion"
                : `${item.category} (${item.urgency})`;

            const tdDesc = document.createElement("td");
            tdDesc.style.padding = "10px";
            tdDesc.textContent = item.description;

            const tdStatus = document.createElement("td");
            tdStatus.style.padding = "10px";
            tdStatus.style.fontWeight = "600";
            tdStatus.textContent = item.status;

            tr.append(tdDate, tdUnit, tdCat, tdDesc, tdStatus);
            printTableBody.appendChild(tr);
          });
        }

        setTimeout(() => {
          window.print();
        }, 250);
      } catch (err) {
        showBannerError(err.message);
      }
    });
  }

  const mobileTabTickets = document.getElementById("mobileTabTickets");
  const mobileTabPrint = document.getElementById("mobileTabPrint");
  const reportSelectionModalEl = document.getElementById(
    "reportSelectionModal"
  );

  if (mobileTabTickets) {
    mobileTabTickets.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      mobileTabTickets.classList.add("active");
      if (mobileTabPrint) mobileTabPrint.classList.remove("active");
    });
  }

  if (reportSelectionModalEl) {
    reportSelectionModalEl.addEventListener("show.bs.modal", () => {
      if (mobileTabPrint) mobileTabPrint.classList.add("active");
      if (mobileTabTickets) mobileTabTickets.classList.remove("active");
    });
    reportSelectionModalEl.addEventListener("hidden.bs.modal", () => {
      if (mobileTabTickets) mobileTabTickets.classList.add("active");
      if (mobileTabPrint) mobileTabPrint.classList.remove("active");
    });
  }

  updateTypeTabsUI();
  loadDashboardData();
};
