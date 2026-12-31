import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";
const KEYS = { access: "uol_access", refresh: "uol_refresh" };

export const tokens = {
  get access() { return localStorage.getItem(KEYS.access); },
  get refresh() { return localStorage.getItem(KEYS.refresh); },
  save({ access, refresh }) {
    if (access) localStorage.setItem(KEYS.access, access);
    if (refresh) localStorage.setItem(KEYS.refresh, refresh);
  },
  clear() { Object.values(KEYS).forEach((key) => localStorage.removeItem(key)); },
};

const api = axios.create({ baseURL, timeout: 20000 });

api.interceptors.request.use((config) => {
  if (tokens.access && !config.anonymous) config.headers.Authorization = `Bearer ${tokens.access}`;
  return config;
});

// Several requests can fail together when the access token expires; they share one refresh.
let refreshing = null;

api.interceptors.response.use((response) => response, async (error) => {
  const { config, response } = error;
  if (response?.status !== 401 || config.anonymous || config.retried || !tokens.refresh) throw error;
  try {
    refreshing ||= axios.post(`${baseURL}/auth/refresh/`, { refresh: tokens.refresh })
      .finally(() => { refreshing = null; });
    const { data } = await refreshing;
    if (!tokens.refresh) throw error; // Logged out while the token was being renewed.
    tokens.save(data);
  } catch (refreshError) {
    // Only end the session if the server refused the token, not if the network dropped.
    if (refreshError.response) {
      tokens.clear();
      window.dispatchEvent(new Event("session-expired"));
    }
    throw error;
  }
  return api({ ...config, retried: true });
});

const flatten = (value) => {
  if (Array.isArray(value)) return value.map(flatten).join(" ");
  if (value && typeof value === "object") return Object.values(value).map(flatten).join(" ");
  return String(value);
};

/** Turns any API failure into { message, fields } for forms and notifications. */
export function readError(error) {
  const { response } = error;
  if (!response) return { message: "Cannot reach the server. Check that the backend is running.", fields: {} };
  if (response.status === 429) return { message: "Too many attempts. Wait a minute and try again.", fields: {} };
  if (response.status >= 500 || typeof response.data !== "object" || !response.data) {
    return { message: "Something went wrong on the server. Please try again.", fields: {} };
  }
  const { detail, non_field_errors: general, ...rest } = response.data;
  const fields = Object.fromEntries(Object.entries(rest).filter(([key]) => !["code", "messages"].includes(key))
    .map(([key, value]) => [key, flatten(value)]));
  const message = detail ? flatten(detail) : general ? flatten(general) : "Please correct the highlighted fields.";
  return { message, fields };
}

export default api;
