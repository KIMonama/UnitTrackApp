import { getToken, clearCurrentUser } from "../state/session.js";

const BASE_URL = "/api/reports";

async function authorizedFetch(url, options = {}) {
  const token = getToken();
  if (!token) {
    window.location.href = "/index.html";
    throw new Error("Session expired.");
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });

  if (response.status === 401 || response.status === 403) {
    clearCurrentUser();
    window.location.href = "/index.html";
    throw new Error("Session expired. Please sign in again.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }
  return data;
}

export const createReport = async (payload) => {
  return authorizedFetch(BASE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
};

export const fetchTenantReports = async () => {
  return authorizedFetch(`${BASE_URL}/tenant`, {
    method: "GET",
  });
};

export const fetchAdminReports = async ({
  unit = "All",
  status = "All",
  type = "all",
} = {}) => {
  const params = new URLSearchParams();
  if (type && type !== "all") params.set("type", type);
  if (unit && unit !== "All") params.set("unit", unit);
  if (status && status !== "All") params.set("status", status);
  const query = params.toString() ? `?${params.toString()}` : "";

  return authorizedFetch(`${BASE_URL}/admin${query}`, {
    method: "GET",
  });
};

export const updateReportStatus = async (reportId, status) => {
  return authorizedFetch(`${BASE_URL}/${encodeURIComponent(reportId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
};

export const deleteResolvedReport = async (reportId) => {
  return authorizedFetch(`${BASE_URL}/${encodeURIComponent(reportId)}`, {
    method: "DELETE",
  });
};
