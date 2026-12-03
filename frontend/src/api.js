// Small wrapper around fetch for talking to the Django API.
const API_URL = (process.env.REACT_APP_API_URL || "http://localhost:8000/api").replace(/\/$/, "");
const TOKEN_KEY = "dreamopedia_token";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable; user just stays logged in for this tab */
  }
}

export class ApiError extends Error {
  constructor(status, data) {
    super(firstMessage(data) || `Request failed (${status})`);
    this.status = status;
    this.data = data || {};
  }
}

function firstMessage(data) {
  if (!data || typeof data !== "object") return null;
  if (data.detail) return data.detail;
  if (data.non_field_errors) return data.non_field_errors[0];
  return null;
}

// The free hosting plan puts the API to sleep when nobody has visited for a while,
// and the first request then takes up to a minute. Let the UI know when a request
// is slow so it can explain what's happening.
const slowListeners = new Set();
let slowCount = 0;
export function onSlowRequests(listener) {
  slowListeners.add(listener);
  return () => slowListeners.delete(listener);
}
function setSlow(delta) {
  slowCount += delta;
  slowListeners.forEach((l) => l(slowCount > 0));
}

export async function api(path, options = {}) {
  let markedSlow = false;
  const timer = setTimeout(() => {
    markedSlow = true;
    setSlow(1);
  }, 4000);
  try {
    return await request(path, options);
  } finally {
    clearTimeout(timer);
    if (markedSlow) setSlow(-1);
  }
}

async function request(path, { method = "GET", body, params } = {}) {
  const url = new URL(API_URL + path);
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
  });
  const headers = { Accept: "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Token ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}
