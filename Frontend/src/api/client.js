/**
 * Tiny fetch wrapper for the PhishGuard API.
 * Keeping it dependency-free (no axios) saves install size and makes every
 * request easy to explain in the viva.
 */

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

export const TOKEN_KEY = "phishguard_token";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

async function request(path, { method = "GET", body, auth = true } = {}) {
  const headers = { Accept: "application/json" };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const token = getToken();
  if (auth && token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new ApiError(
      "Cannot reach the PhishGuard server. Make sure the backend is running on port 5000.",
      0
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Some errors (for example a proxy failure) may not return JSON.
    data = null;
  }

  if (!response.ok) {
    // A protected request failed because the token is missing/expired.
    if (response.status === 401 && auth && token) {
      window.dispatchEvent(new Event("phishguard:unauthorized"));
    }

    throw new ApiError(
      data?.message || `Request failed with status ${response.status}.`,
      response.status
    );
  }

  return data;
}

export const api = {
  register: (payload) =>
    request("/auth/register", { method: "POST", body: payload, auth: false }),

  login: (payload) =>
    request("/auth/login", { method: "POST", body: payload, auth: false }),

  getMe: () => request("/auth/me"),

  analyze: (payload) =>
    request("/analyze", { method: "POST", body: payload }),

  getHistory: ({ page = 1, limit = 8, classification = "", q = "" } = {}) => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit)
    });
    if (classification) params.set("classification", classification);
    if (q) params.set("q", q);
    return request(`/history?${params.toString()}`);
  },

  getScan: (id) => request(`/history/${id}`),

  deleteScan: (id) => request(`/history/${id}`, { method: "DELETE" }),

  getStats: () => request("/dashboard/stats")
};
