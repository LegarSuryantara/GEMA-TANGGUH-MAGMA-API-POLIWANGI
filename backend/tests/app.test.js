const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { createApp } = require("../app");

const config = {
  app:{ port: 0, corsOrigins: ["http://localhost:5173"] },
};

let server;
let baseUrl;

before(async () => {
  // Rute di file ini tidak menyentuh database.
  server = createApp(config, null).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

test("GET /api/health answers ok", async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: "ok" });
});

test("responses carry helmet security headers", async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("x-powered-by"), null);
});

test("CORS allows a configured origin", async () => {
  const res = await fetch(`${baseUrl}/api/health`, { headers: { Origin: "http://localhost:5173" } });
  assert.equal(res.headers.get("access-control-allow-origin"), "http://localhost:5173");
});

test("CORS does not allow an unknown origin", async () => {
  const res = await fetch(`${baseUrl}/api/health`, { headers: { Origin: "https://evil.example" } });
  assert.equal(res.headers.get("access-control-allow-origin"), null);
});

test("malformed JSON body answers 400 as JSON", async () => {
  const res = await fetch(`${baseUrl}/api/health`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{bad",
  });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { message: "Body JSON tidak valid." });
});

test("oversized JSON body answers 413 as JSON", async () => {
  const res = await fetch(`${baseUrl}/api/health`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: "x".repeat(200 * 1024) }),
  });
  assert.equal(res.status, 413);
  assert.deepEqual(await res.json(), { message: "Body terlalu besar." });
});

test("unsupported JSON charset answers 415 as JSON", async () => {
  const res = await fetch(`${baseUrl}/api/health`, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=latin1" },
    body: "{}",
  });
  assert.equal(res.status, 415);
  assert.deepEqual(await res.json(), { message: "Permintaan tidak valid." });
});

test("unexpected errors answer 500 without details", async (t) => {
  const { errorHandler } = require("../api/middleware/error.middleware");
  const boomApp = express();
  boomApp.get("/boom", () => {
    throw new Error("rahasia internal: SELECT * FROM users");
  });
  boomApp.use(errorHandler);
  const boomServer = boomApp.listen(0);
  t.after(() => boomServer.close());
  t.mock.method(console, "error", () => {});
  await new Promise((resolve) => boomServer.once("listening", resolve));

  const res = await fetch(`http://127.0.0.1:${boomServer.address().port}/boom`);
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { message: "Terjadi kesalahan pada server." });
});

test("HttpError answers with its own status and message", async (t) => {
  const { errorHandler } = require("../api/middleware/error.middleware");
  const { HttpError } = require("../api/helpers/http.error.helper");
  const errApp = express();
  errApp.get("/conflict", () => {
    throw new HttpError(409, "Email sudah terdaftar.");
  });
  errApp.use(errorHandler);
  const errServer = errApp.listen(0);
  t.after(() => errServer.close());
  await new Promise((resolve) => errServer.once("listening", resolve));

  const res = await fetch(`http://127.0.0.1:${errServer.address().port}/conflict`);
  assert.equal(res.status, 409);
  assert.deepEqual(await res.json(), { message: "Email sudah terdaftar." });
});

test("unknown routes answer 404 as JSON", async () => {
  const res = await fetch(`${baseUrl}/api/tidak-ada`);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { message: "Not found" });
});
