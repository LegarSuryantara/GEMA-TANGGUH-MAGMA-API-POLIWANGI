const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../app");

const config = {
  app:{ port: 0, corsOrigins: ["http://localhost:5173"] },
};

let server;
let baseUrl;

before(async () => {
  server = createApp(config).listen(0);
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

test("unknown routes answer 404 as JSON", async () => {
  const res = await fetch(`${baseUrl}/api/tidak-ada`);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { message: "Not found" });
});
