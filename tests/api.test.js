import test from "node:test";
import assert from "node:assert/strict";
import {
  API_BASE_URL,
  USE_MOCK,
  apiRequest,
  getAuthToken,
  getStoredUser,
  resolveApiUrl,
  setAuthToken,
  setStoredUser,
  urlBase64ToUint8Array,
} from "../src/lib/api.js";

test("resolveApiUrl normalizes relative and absolute paths cleanly", () => {
  assert.equal(resolveApiUrl(""), "");
  assert.equal(resolveApiUrl("https://example.com/uploads/a.png"), "https://example.com/uploads/a.png");
  assert.equal(resolveApiUrl("/api/health"), `${API_BASE_URL}/api/health`);
  assert.equal(resolveApiUrl("api/reports"), `${API_BASE_URL}/api/reports`);
  assert.equal(typeof USE_MOCK, "boolean");
});

test("setAuthToken, getAuthToken, and user storage persist session safely across refresh", (t) => {
  const store = new Map();
  const prevStorage = globalThis.localStorage;
  t.after(() => {
    setAuthToken(null);
    setStoredUser(null);
    globalThis.localStorage = prevStorage;
  });

  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };

  setAuthToken("jwt-demo-token");
  setStoredUser({ id: 2, name: "Relawan Demo", role: "relawan", isVerified: true });
  assert.equal(getAuthToken(), "jwt-demo-token");
  assert.equal(getStoredUser().name, "Relawan Demo");
  assert.equal(store.get("gema_auth_token_v1"), "jwt-demo-token");

  setAuthToken(null);
  assert.equal(getAuthToken(), null);
  assert.equal(getStoredUser(), null);
  assert.equal(store.has("gema_auth_token_v1"), false);
});

test("urlBase64ToUint8Array decodes URL-safe base64 VAPID keys", () => {
  // Base64URL for ASCII "Man" is "TWFu", "Ma" is "TWE" (needs padding)
  const arr = urlBase64ToUint8Array("TWE");
  assert.deepEqual(Array.from(arr), [77, 97]);
});

test("apiRequest sends Bearer header, JSON body, FormData, and throws with HTTP status", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
    setAuthToken(null);
  });

  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    if (String(url).includes("/fail")) {
      return new Response(JSON.stringify({ message: "Ditolak RBAC" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  setAuthToken("secret-jwt-123");
  const res = await apiRequest("/api/residents", {
    method: "POST",
    body: { name: "Mbah Suyati" },
  });
  assert.deepEqual(res, { ok: true });
  assert.equal(calls[0].init.headers.Authorization, "Bearer secret-jwt-123");
  assert.equal(calls[0].init.headers["Content-Type"], "application/json");

  const fd = new FormData();
  fd.set("type", "Hujan Abu");
  await apiRequest("/api/reports", { method: "POST", body: fd, isFormData: true });
  assert.equal(calls[1].init.headers["Content-Type"], undefined);
  assert.equal(calls[1].init.body, fd);

  await assert.rejects(
    () => apiRequest("/api/fail"),
    (err) => err.status === 403 && err.message === "Ditolak RBAC"
  );
});
