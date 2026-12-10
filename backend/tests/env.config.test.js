const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadConfig, parseDatabaseUrl } = require("../api/config/env.config");

const SECRET = "x".repeat(32);

function validEnv(overrides = {}) {
  return {
    NODE_ENV: "development",
    APP_PORT: "8084",
    APP_CORS_ORIGINS: "http://localhost:5173, https://gema.example.id",
    JWT_SECRET: SECRET,
    DATABASE_URL: "mysql://gema:rahasia@127.0.0.1:3306/gema_tangguh",
    MAGMA_MODE: "fixture",
    MAGMA_BASE_URL: "https://vsi.esdm.go.id/data",
    ...overrides,
  };
}

test("loadConfig reads a valid environment", () => {
  const config = loadConfig(validEnv());

  assert.equal(config.app.port, 8084);
  assert.deepEqual(config.app.corsOrigins, ["http://localhost:5173", "https://gema.example.id"]);
  assert.equal(config.jwt.secret, SECRET);
  assert.equal(config.database.url, "mysql://gema:rahasia@127.0.0.1:3306/gema_tangguh");
  assert.equal(config.magma.mode, "fixture");
  assert.equal(config.magma.baseUrl, "https://vsi.esdm.go.id/data");
});

test("loadConfig rejects a missing JWT_SECRET", () => {
  assert.throws(() => loadConfig(validEnv({ JWT_SECRET: undefined })), /JWT_SECRET/);
});

test("loadConfig rejects a JWT_SECRET shorter than 32 characters", () => {
  assert.throws(() => loadConfig(validEnv({ JWT_SECRET: "x".repeat(31) })), /JWT_SECRET/);
});

test("loadConfig rejects a missing DATABASE_URL", () => {
  assert.throws(() => loadConfig(validEnv({ DATABASE_URL: "" })), /DATABASE_URL/);
});

test("loadConfig rejects a DATABASE_URL that is not mysql://", () => {
  assert.throws(() => loadConfig(validEnv({ DATABASE_URL: "postgres://u:p@h/db" })), /DATABASE_URL/);
});

test("loadConfig error messages never contain secret values", () => {
  const env = validEnv({ DATABASE_URL: "nota url p4ssw0rd-bocor", JWT_SECRET: "pendek-r4hasia" });
  assert.throws(() => loadConfig(env), (err) => {
    assert.doesNotMatch(err.message, /p4ssw0rd-bocor|pendek-r4hasia/);
    return true;
  });
});

test("loadConfig requires MAGMA credentials in live mode", () => {
  const env = validEnv({ MAGMA_MODE: "live", MAGMA_APP_ID: "", MAGMA_SECRET_KEY: "" });
  assert.throws(() => loadConfig(env), /MAGMA_APP_ID[\s\S]*MAGMA_SECRET_KEY|MAGMA_SECRET_KEY[\s\S]*MAGMA_APP_ID/);
});

test("loadConfig accepts live mode with MAGMA credentials", () => {
  const config = loadConfig(
    validEnv({ MAGMA_MODE: "live", MAGMA_APP_ID: "app", MAGMA_SECRET_KEY: "key", APP_DATA_KEY: "ab".repeat(32) }),
  );
  assert.equal(config.magma.appId, "app");
  assert.equal(config.magma.secretKey, "key");
});

test("loadConfig reads VOLUNTEER_REQUIRE_VERIFICATION", () => {
  assert.equal(loadConfig(validEnv({ VOLUNTEER_REQUIRE_VERIFICATION: "0" })).volunteerRequireVerification, false);
  assert.equal(loadConfig(validEnv({ VOLUNTEER_REQUIRE_VERIFICATION: "1" })).volunteerRequireVerification, true);
  assert.equal(loadConfig(validEnv()).volunteerRequireVerification, true);
});

const DATA_KEY = "ab".repeat(32);

test("loadConfig requires APP_DATA_KEY in live mode", () => {
  const env = validEnv({ MAGMA_MODE: "live", MAGMA_APP_ID: "app", MAGMA_SECRET_KEY: "key", APP_DATA_KEY: "" });
  assert.throws(() => loadConfig(env), /APP_DATA_KEY/);
});

test("loadConfig rejects an APP_DATA_KEY that is not 64 hex", () => {
  assert.throws(() => loadConfig(validEnv({ APP_DATA_KEY: "zz".repeat(32) })), /APP_DATA_KEY/);
  assert.throws(() => loadConfig(validEnv({ APP_DATA_KEY: "ab".repeat(31) })), /APP_DATA_KEY/);
  assert.throws(() => loadConfig(validEnv({ APP_DATA_KEY: "kunci-bocor-123" })), (err) => {
    assert.doesNotMatch(err.message, /kunci-bocor-123/);
    return true;
  });
});

test("loadConfig exposes dataKey and magma.token", () => {
  const config = loadConfig(validEnv({ APP_DATA_KEY: DATA_KEY, MAGMA_TOKEN: "tok-env" }));
  assert.equal(config.dataKey, DATA_KEY);
  assert.equal(config.magma.token, "tok-env");

  const empty = loadConfig(validEnv());
  assert.equal(empty.dataKey, "");
  assert.equal(empty.magma.token, "");
});

test("parseDatabaseUrl splits the URL and decodes credentials", () => {
  assert.deepEqual(parseDatabaseUrl("mysql://gema:p%40ss%3Aw0rd@db:3307/gema_tangguh"), {
    host: "db",
    port: 3307,
    user: "gema",
    password: "p@ss:w0rd",
    database: "gema_tangguh",
  });
});

test("parseDatabaseUrl defaults the port to 3306", () => {
  assert.equal(parseDatabaseUrl("mysql://gema:x@localhost/gema_tangguh").port, 3306);
});

test("parseDatabaseUrl rejects an invalid URL without echoing it", () => {
  assert.throws(() => parseDatabaseUrl("bukan url p4ssw0rd-bocor"), (err) => {
    assert.match(err.message, /DATABASE_URL/);
    assert.doesNotMatch(err.message, /p4ssw0rd-bocor/);
    assert.equal(err.input, undefined);
    return true;
  });
});
