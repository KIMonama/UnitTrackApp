const USER_KEY = "unittrack_session_user";
const TOKEN_KEY = "unittrack_session_token";

export const saveCurrentUser = (user, token) => {
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  if (token) {
    sessionStorage.setItem(TOKEN_KEY, token);
  }
};

export const getToken = () => {
  return sessionStorage.getItem(TOKEN_KEY);
};

export const getCurrentUser = () => {
  const raw = sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const clearCurrentUser = () => {
  sessionStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
};

export const requireRole = (expectedRole) => {
  const token = getToken();
  const user = getCurrentUser();
  if (!token || !user || user.role !== expectedRole) {
    clearCurrentUser();
    window.location.href = "/index.html";
    return null;
  }
  return user;
};
