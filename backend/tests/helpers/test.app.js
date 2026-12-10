// Menjalankan app di port acak untuk tes integrasi.
const { loadConfig } = require("../../api/config/env.config");

const TEST_SECRET = "tes-".repeat(10);
const TEST_DATA_KEY = "ab".repeat(32);

function testConfig(overrides = {}) {
  return loadConfig({
    JWT_SECRET: TEST_SECRET,
    DATABASE_URL: "mysql://tidak-dipakai@localhost/tidak_dipakai",
    MAGMA_BASE_URL: "https://vsi.esdm.go.id/data",
    VOLUNTEER_REQUIRE_VERIFICATION: "1",
    APP_DATA_KEY: TEST_DATA_KEY,
    ...overrides,
  });
}

async function startServer(app) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  return { server, baseUrl: `http://127.0.0.1:${server.address().port}` };
}

const postJson = (url, body) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

module.exports = { TEST_SECRET, TEST_DATA_KEY, testConfig, startServer, postJson };
