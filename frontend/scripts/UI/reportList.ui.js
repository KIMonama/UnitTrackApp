import { fetchTenantReports } from "../api/reports.api.js";

function getStatusBadgeClass(status) {
  switch (status) {
    case "Resolved":
      return "ut-status-badge ut-status-resolved";
    case "In Progress":
      return "ut-status-badge ut-status-progress";
    default:
      return "ut-status-badge ut-status-pending";
  }
}

function getUrgencyBadgeClass(urgency) {
  switch (urgency) {
    case "Urgent":
      return "ut-status-badge ut-urgency-urgent";
    case "Medium":
      return "ut-status-badge ut-urgency-medium";
    default:
      return "ut-status-badge ut-urgency-low";
  }
}

function isSafeImageDataUrl(value) {
  return (
    typeof value === "string" &&
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value)
  );
}

export const loadTenantReportsModal = async () => {
  const list = document.getElementById("reportsList");
  if (!list) return;

  list.innerHTML = "";
  const loadingDiv = document.createElement("div");
  loadingDiv.className = "p-4 text-center text-muted small";
  loadingDiv.textContent = "Loading reports from database...";
  list.appendChild(loadingDiv);

  try {
    const data = await fetchTenantReports();
    const reports = Array.isArray(data.reports) ? data.reports : [];
    list.innerHTML = "";

    if (reports.length === 0) {
      const empty = document.createElement("div");
      empty.className = "p-4 text-center text-muted small";
      empty.textContent = "No maintenance reports submitted yet for this unit.";
      list.appendChild(empty);
      return;
    }

    reports.forEach((report) => {
      const isSuggestion = report.reportType === "suggestion";
      const item = document.createElement("div");
      item.className = "list-group-item p-3 border-bottom";

      const topRow = document.createElement("div");
      topRow.className =
        "d-flex justify-content-between align-items-center gap-2 mb-2";

      const titleGroup = document.createElement("div");
      titleGroup.className = "d-flex align-items-center gap-2 flex-wrap";

      const catSpan = document.createElement("span");
      catSpan.className = "fw-bold text-dark small d-inline-flex align-items-center gap-1";
      if (isSuggestion) {
        const icon = document.createElement("i");
        icon.className = "bi bi-lightbulb text-primary";
        const label = document.createElement("span");
        label.textContent = "Suggestion";
        catSpan.append(icon, label);
      } else {
        catSpan.textContent = report.category || "Maintenance";
      }

      const idSpan = document.createElement("span");
      idSpan.className = "ut-mono text-muted";
      idSpan.style.fontSize = "0.75rem";
      idSpan.textContent = report.reportId || "";

      titleGroup.append(catSpan, idSpan);

      const statusBadge = document.createElement("span");
      statusBadge.className = getStatusBadgeClass(report.status);
      statusBadge.textContent = report.status || "Pending";

      topRow.append(titleGroup, statusBadge);

      const desc = document.createElement("p");
      desc.className = "small text-secondary mb-2";
      desc.textContent = report.description || "";

      const metaRow = document.createElement("div");
      metaRow.className =
        "d-flex justify-content-between align-items-center gap-2";

      if (isSuggestion) {
        const kindMeta = document.createElement("small");
        kindMeta.className = "text-muted fw-medium";
        kindMeta.textContent = "Property Suggestion";
        metaRow.appendChild(kindMeta);
      } else {
        const urgencyBadge = document.createElement("span");
        urgencyBadge.className = getUrgencyBadgeClass(report.urgency);
        urgencyBadge.textContent = report.urgency || "Low";
        metaRow.appendChild(urgencyBadge);
      }

      const dateSpan = document.createElement("small");
      dateSpan.className = "text-muted ut-tabular";
      dateSpan.textContent = report.dateSubmitted
        ? new Date(report.dateSubmitted).toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "";

      metaRow.appendChild(dateSpan);
      item.append(topRow, desc);

      if (!isSuggestion && isSafeImageDataUrl(report.photoData)) {
        const imgWrap = document.createElement("div");
        imgWrap.className = "mb-2";
        const img = document.createElement("img");
        img.src = report.photoData;
        img.alt = "Attached maintenance photo";
        img.className = "ut-photo-thumb";
        imgWrap.appendChild(img);
        item.appendChild(imgWrap);
      }

      item.appendChild(metaRow);
      list.appendChild(item);
    });
  } catch (err) {
    list.innerHTML = "";
    const errorBox = document.createElement("div");
    errorBox.className = "p-4 text-center text-danger small";
    errorBox.textContent = err.message || "Could not load reports.";
    list.appendChild(errorBox);
  }
};
