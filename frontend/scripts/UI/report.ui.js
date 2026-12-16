import { requireRole, clearCurrentUser } from "../state/session.js";
import { createReport } from "../api/reports.api.js";
import { renderCategorySuggestions } from "./suggestions.js";
import { loadTenantReportsModal } from "./reportList.ui.js";

function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const maxDim = 1024;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export const initTenantReportView = () => {
  const user = requireRole("tenant");
  if (!user) return;

  const sessionBadge = document.getElementById("tenantSessionBadge");
  if (sessionBadge) {
    sessionBadge.textContent = "";
    const prefix = document.createElement("span");
    prefix.className = "d-none d-sm-inline";
    prefix.textContent = "Logged in as:\u00a0";
    const unitText = document.createElement("span");
    unitText.textContent = user.unit;
    sessionBadge.append(prefix, unitText);
  }

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      clearCurrentUser();
      window.location.href = "/index.html";
    });
  }

  const choiceSection = document.getElementById("tenantChoiceSection");
  const chooseMaintenanceBtn = document.getElementById("chooseMaintenanceBtn");
  const chooseSuggestionBtn = document.getElementById("chooseSuggestionBtn");
  const backFromMaintenanceBtn = document.getElementById("backFromMaintenanceBtn");
  const backFromSuggestionBtn = document.getElementById("backFromSuggestionBtn");

  const categoryButtons = document.querySelectorAll(".ut-category-pill");
  const categoryHiddenInput = document.getElementById("selectedCategory");
  const descriptionInput = document.getElementById("description");
  const urgencySelect = document.getElementById("urgency");
  const photoInput = document.getElementById("photoInput");
  const photoPreviewBox = document.getElementById("photoPreviewBox");
  const photoPreviewImg = document.getElementById("photoPreviewImg");
  const removePhotoBtn = document.getElementById("removePhotoBtn");
  const reportForm = document.getElementById("reportForm");
  const formSection = document.getElementById("reportFormSection");

  const suggestionSection = document.getElementById("suggestionFormSection");
  const suggestionForm = document.getElementById("suggestionForm");
  const suggestionInput = document.getElementById("suggestionInput");
  const suggestionAlert = document.getElementById("suggestionAlert");
  const suggestionAlertText = document.getElementById("suggestionAlertText");
  const submitSuggestionBtn = document.getElementById("submitSuggestionBtn");

  const confirmationSection = document.getElementById("reportConfirmationSection");
  const confirmTitle = document.getElementById("confirmTitle");
  const confirmSubtitle = document.getElementById("confirmSubtitle");
  const confirmTicketId = document.getElementById("confirmTicketId");
  const confirmSummary = document.getElementById("confirmSummary");
  const submitAnotherBtn = document.getElementById("submitAnotherBtn");
  const copyTicketBtn = document.getElementById("copyTicketBtn");
  const alertBox = document.getElementById("reportAlert");
  const alertText = document.getElementById("reportAlertText");
  const submitBtn = document.getElementById("submitReportBtn");
  const reportsModalEl = document.getElementById("reportsModal");

  let selectedCategory = "";
  let compressedPhotoData = null;
  let lastSubmittedReport = null;

  const showError = (msg) => {
    if (!alertBox || !alertText) return;
    if (!msg) {
      alertBox.classList.add("d-none");
      alertText.textContent = "";
    } else {
      alertText.textContent = msg;
      alertBox.classList.remove("d-none");
    }
  };

  const showSuggestionError = (msg) => {
    if (!suggestionAlert || !suggestionAlertText) return;
    if (!msg) {
      suggestionAlert.classList.add("d-none");
      suggestionAlertText.textContent = "";
    } else {
      suggestionAlertText.textContent = msg;
      suggestionAlert.classList.remove("d-none");
    }
  };

  const resetForms = () => {
    if (reportForm) reportForm.reset();
    if (suggestionForm) suggestionForm.reset();
    selectedCategory = "";
    compressedPhotoData = null;
    if (categoryHiddenInput) categoryHiddenInput.value = "";
    categoryButtons.forEach((b) => {
      b.classList.remove("active");
      b.setAttribute("aria-pressed", "false");
    });
    const sug = document.getElementById("descriptionSuggestions");
    if (sug) {
      sug.innerHTML = "";
      sug.classList.add("d-none");
    }
    if (photoPreviewBox) photoPreviewBox.classList.add("d-none");
    if (photoPreviewImg) photoPreviewImg.src = "";
    showError("");
    showSuggestionError("");
  };

  const showView = (viewName) => {
    if (choiceSection) {
      choiceSection.classList.toggle("d-none", viewName !== "choice");
    }
    if (formSection) {
      formSection.classList.toggle("d-none", viewName !== "maintenance");
    }
    if (suggestionSection) {
      suggestionSection.classList.toggle("d-none", viewName !== "suggestion");
    }
    if (confirmationSection) {
      confirmationSection.classList.toggle("d-none", viewName !== "confirmation");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (chooseMaintenanceBtn) {
    chooseMaintenanceBtn.addEventListener("click", () => {
      showError("");
      showView("maintenance");
    });
  }

  if (chooseSuggestionBtn) {
    chooseSuggestionBtn.addEventListener("click", () => {
      showSuggestionError("");
      showView("suggestion");
      if (suggestionInput) {
        setTimeout(() => suggestionInput.focus(), 120);
      }
    });
  }

  if (backFromMaintenanceBtn) {
    backFromMaintenanceBtn.addEventListener("click", () => {
      showError("");
      showView("choice");
    });
  }

  if (backFromSuggestionBtn) {
    backFromSuggestionBtn.addEventListener("click", () => {
      showSuggestionError("");
      showView("choice");
    });
  }

  categoryButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedCategory = btn.dataset.category || "";
      if (categoryHiddenInput) categoryHiddenInput.value = selectedCategory;

      categoryButtons.forEach((other) => {
        const isSelected = other === btn;
        other.classList.toggle("active", isSelected);
        other.setAttribute("aria-pressed", String(isSelected));
      });

      renderCategorySuggestions(selectedCategory, descriptionInput);
      showError("");
    });
  });

  if (photoInput) {
    photoInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) {
        compressedPhotoData = null;
        if (photoPreviewBox) photoPreviewBox.classList.add("d-none");
        return;
      }

      if (!file.type.startsWith("image/")) {
        showError("Please select a valid image file (PNG, JPG, WEBP, GIF).");
        photoInput.value = "";
        return;
      }

      try {
        compressedPhotoData = await compressImageFile(file);
        if (photoPreviewImg) photoPreviewImg.src = compressedPhotoData;
        if (photoPreviewBox) photoPreviewBox.classList.remove("d-none");
        showError("");
      } catch (err) {
        showError(err.message);
        compressedPhotoData = null;
      }
    });
  }

  if (removePhotoBtn) {
    removePhotoBtn.addEventListener("click", () => {
      compressedPhotoData = null;
      if (photoInput) photoInput.value = "";
      if (photoPreviewImg) photoPreviewImg.src = "";
      if (photoPreviewBox) photoPreviewBox.classList.add("d-none");
    });
  }

  if (reportForm) {
    reportForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      showError("");

      if (!selectedCategory) {
        showError("Please choose a maintenance category.");
        return;
      }

      const urgency = urgencySelect ? urgencySelect.value : "";
      if (!urgency) {
        showError("Please select an urgency level.");
        return;
      }

      const description = descriptionInput ? descriptionInput.value.trim() : "";
      if (!description) {
        showError("Please enter a description of the issue.");
        return;
      }

      const origText = submitBtn ? submitBtn.innerHTML : "Submit Report";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting...";
      }

      try {
        const result = await createReport({
          reportType: "maintenance",
          category: selectedCategory,
          urgency,
          description,
          photoData: compressedPhotoData,
        });

        lastSubmittedReport = result.report;
        if (confirmTitle) confirmTitle.textContent = "Maintenance Report Submitted";
        if (confirmSubtitle) {
          confirmSubtitle.textContent =
            "Your maintenance ticket has been saved and is now visible to the property owner.";
        }
        if (confirmTicketId) {
          confirmTicketId.textContent = result.report?.reportId || "Saved";
        }
        if (confirmSummary) {
          confirmSummary.textContent = `${user.unit} • ${selectedCategory} (${urgency})`;
        }

        showView("confirmation");
      } catch (err) {
        showError(err.message || "Failed to submit report.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = origText;
        }
      }
    });
  }

  if (suggestionForm) {
    suggestionForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      showSuggestionError("");

      const description = suggestionInput ? suggestionInput.value.trim() : "";
      if (!description) {
        showSuggestionError("Please enter your suggestion before submitting.");
        return;
      }

      const origText = submitSuggestionBtn
        ? submitSuggestionBtn.innerHTML
        : "Submit Suggestion";
      if (submitSuggestionBtn) {
        submitSuggestionBtn.disabled = true;
        submitSuggestionBtn.textContent = "Submitting...";
      }

      try {
        const result = await createReport({
          reportType: "suggestion",
          description,
        });

        lastSubmittedReport = result.report;
        if (confirmTitle) confirmTitle.textContent = "Suggestion Submitted";
        if (confirmSubtitle) {
          confirmSubtitle.textContent =
            "Your suggestion has been saved and shared with the property owner.";
        }
        if (confirmTicketId) {
          confirmTicketId.textContent = result.report?.reportId || "Saved";
        }
        if (confirmSummary) {
          confirmSummary.textContent = `${user.unit} • Suggestion`;
        }

        showView("confirmation");
      } catch (err) {
        showSuggestionError(err.message || "Failed to submit suggestion.");
      } finally {
        if (submitSuggestionBtn) {
          submitSuggestionBtn.disabled = false;
          submitSuggestionBtn.innerHTML = origText;
        }
      }
    });
  }

  if (submitAnotherBtn) {
    submitAnotherBtn.addEventListener("click", () => {
      resetForms();
      showView("choice");
    });
  }

  if (copyTicketBtn) {
    copyTicketBtn.addEventListener("click", async () => {
      if (!lastSubmittedReport) return;
      const isSuggestion = lastSubmittedReport.reportType === "suggestion";
      const summary = isSuggestion
        ? [
            `UnitTrack Suggestion ${lastSubmittedReport.reportId}`,
            `Unit: ${lastSubmittedReport.unit}`,
            `Suggestion: ${lastSubmittedReport.description}`,
          ].join("\n")
        : [
            `UnitTrack Ticket ${lastSubmittedReport.reportId}`,
            `Unit: ${lastSubmittedReport.unit}`,
            `Category: ${lastSubmittedReport.category}`,
            `Urgency: ${lastSubmittedReport.urgency}`,
            `Details: ${lastSubmittedReport.description}`,
          ].join("\n");
      try {
        await navigator.clipboard.writeText(summary);
        copyTicketBtn.textContent = "Copied";
        setTimeout(() => {
          copyTicketBtn.innerHTML =
            '<i class="bi bi-clipboard me-1"></i> Copy Ticket Summary';
        }, 1800);
      } catch {
        // Clipboard unavailable
      }
    });
  }

  const mobileTabReport = document.getElementById("mobileTabReport");
  const mobileTabReports = document.getElementById("mobileTabReports");

  if (mobileTabReport) {
    mobileTabReport.addEventListener("click", () => {
      resetForms();
      showView("choice");
      mobileTabReport.classList.add("active");
      if (mobileTabReports) mobileTabReports.classList.remove("active");
    });
  }

  if (reportsModalEl) {
    reportsModalEl.addEventListener("show.bs.modal", () => {
      if (mobileTabReports) mobileTabReports.classList.add("active");
      if (mobileTabReport) mobileTabReport.classList.remove("active");
      loadTenantReportsModal();
    });
    reportsModalEl.addEventListener("hidden.bs.modal", () => {
      if (mobileTabReport) mobileTabReport.classList.add("active");
      if (mobileTabReports) mobileTabReports.classList.remove("active");
    });
  }
};
