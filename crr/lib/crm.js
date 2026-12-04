// Links to the SALES_CRM React app, which is served from the same domain as CRR (/crr).
// The CRM keeps its login token in localStorage under "authToken" (frontend/src/services/authApi.js).
export const CRM_TOKEN_KEY = "authToken";
export const CRM_LOGIN_URL = "/";
export const CRM_DASHBOARD_URL = "/dashboard";

export function getCrmToken() {
  try {
    return localStorage.getItem(CRM_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

// Email inside the CRM token (only to notice a different CRM user; the server checks the token).
export function crmTokenEmail(token) {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return String(JSON.parse(atob(part)).email || "").trim().toLowerCase();
  } catch {
    return "";
  }
}
