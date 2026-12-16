export const loginTenant = async (unit) => {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role: "tenant", unit }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Unable to start tenant session.");
  }
  return data;
};

export const loginAdmin = async (phone) => {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role: "admin", phone }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.message || "Invalid admin phone number.");
    err.code = data.code;
    throw err;
  }
  return data;
};

export const getAdminStatus = async () => {
  const response = await fetch("/api/auth/admin-status");
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    return { configured: true };
  }
  return data;
};

export const claimAdminPhone = async (phone) => {
  const response = await fetch("/api/auth/admin-claim", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Unable to configure admin phone.");
  }
  return data;
};
