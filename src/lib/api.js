// Klien HTTP ke backend internal GEMA-TANGGUH.
// Sesuai Ketentuan Teknis Bab 2.6: frontend TIDAK PERNAH memanggil server MAGMA secara langsung
// dan tidak menyimpan kredensial/token MAGMA. Token JWT sesi pengguna hanya disimpan di memori JS.

const RAW_BASE = String(
  (import.meta.env ? import.meta.env.VITE_API_BASE_URL : undefined) ?? "http://localhost:8084"
).trim();
export const API_BASE_URL = RAW_BASE.replace(/\/+$/, "");
export const USE_MOCK =
  String((import.meta.env ? import.meta.env.VITE_USE_MOCK : undefined) ?? "false").toLowerCase() ===
  "true";

let authToken = null;

export function setAuthToken(token) {
  authToken = token || null;
}

export function getAuthToken() {
  return authToken;
}

export function resolveApiUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

export async function apiRequest(path, { method = "GET", body, token = authToken, isFormData = false, signal } = {}) {
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined && !isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(resolveApiUrl(path), {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    signal,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.message || `Permintaan gagal (HTTP ${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = globalThis.atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    output[i] = rawData.charCodeAt(i);
  }
  return output;
}
