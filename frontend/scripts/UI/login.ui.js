import {
  loginTenant,
  loginAdmin,
  getAdminStatus,
  claimAdminPhone,
} from "../api/auth.api.js";
import { saveCurrentUser } from "../state/session.js";

export const initEntryAuthUI = () => {
  const tenantForm = document.getElementById("tenantLoginForm");
  const tenantSelect = document.getElementById("tenantUnitSelect");
  const tenantAlert = document.getElementById("tenantLoginAlert");
  const tenantAlertText = document.getElementById("tenantLoginAlertText");

  const adminModalEl = document.getElementById("adminLoginModal");
  const adminForm = document.getElementById("adminLoginForm");
  const adminPhoneInput = document.getElementById("adminPhoneInput");
  const adminAlert = document.getElementById("adminLoginAlert");
  const adminAlertText = document.getElementById("adminLoginAlertText");
  const adminSetupNotice = document.getElementById("adminSetupNotice");
  const adminSubmitBtn = document.getElementById("adminSubmitBtn");

  let needsFirstRunSetup = false;

  const showAlert = (box, textEl, msg) => {
    if (!box || !textEl) return;
    if (!msg) {
      box.classList.add("d-none");
      textEl.textContent = "";
    } else {
      textEl.textContent = msg;
      box.classList.remove("d-none");
    }
  };

  if (tenantForm && tenantSelect) {
    tenantForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      showAlert(tenantAlert, tenantAlertText, "");

      const unit = tenantSelect.value;
      if (!unit) {
        showAlert(
          tenantAlert,
          tenantAlertText,
          "Please select your unit or General before continuing."
        );
        return;
      }

      const submitBtn = tenantForm.querySelector('button[type="submit"]');
      const originalText = submitBtn ? submitBtn.textContent : "Continue";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Signing in...";
      }

      try {
        const data = await loginTenant(unit);
        saveCurrentUser(data.user, data.token);
        window.location.href = "/Tenant/report.html";
      } catch (err) {
        showAlert(tenantAlert, tenantAlertText, err.message);
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
        }
      }
    });
  }

  if (adminModalEl) {
    adminModalEl.addEventListener("show.bs.modal", async () => {
      showAlert(adminAlert, adminAlertText, "");
      if (adminPhoneInput) adminPhoneInput.value = "";
      try {
        const status = await getAdminStatus();
        needsFirstRunSetup = !status.configured;
        if (adminSetupNotice) {
          adminSetupNotice.classList.toggle("d-none", !needsFirstRunSetup);
        }
        if (adminSubmitBtn) {
          adminSubmitBtn.textContent = needsFirstRunSetup
            ? "Save & Open Dashboard"
            : "Access Dashboard";
        }
      } catch {
        needsFirstRunSetup = false;
      }
    });
  }

  if (adminForm && adminPhoneInput) {
    adminForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      showAlert(adminAlert, adminAlertText, "");

      const phone = adminPhoneInput.value.trim();
      if (!phone) {
        showAlert(
          adminAlert,
          adminAlertText,
          "Please enter your authorized admin phone number."
        );
        return;
      }

      const originalText = adminSubmitBtn
        ? adminSubmitBtn.textContent
        : "Access Dashboard";
      if (adminSubmitBtn) {
        adminSubmitBtn.disabled = true;
        adminSubmitBtn.textContent = "Verifying...";
      }

      try {
        let data;
        if (needsFirstRunSetup) {
          data = await claimAdminPhone(phone);
        } else {
          try {
            data = await loginAdmin(phone);
          } catch (loginErr) {
            if (loginErr.code === "ADMIN_SETUP_REQUIRED") {
              needsFirstRunSetup = true;
              if (adminSetupNotice) adminSetupNotice.classList.remove("d-none");
              if (adminSubmitBtn) {
                adminSubmitBtn.disabled = false;
                adminSubmitBtn.textContent = "Save & Open Dashboard";
              }
              showAlert(adminAlert, adminAlertText, loginErr.message);
              return;
            }
            throw loginErr;
          }
        }

        saveCurrentUser(data.user, data.token);
        window.location.href = "/Admin/owner-dashboard.html";
      } catch (err) {
        showAlert(adminAlert, adminAlertText, err.message);
        if (adminSubmitBtn) {
          adminSubmitBtn.disabled = false;
          adminSubmitBtn.textContent = originalText;
        }
      }
    });
  }
};
