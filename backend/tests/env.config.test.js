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

const VAPID = {
  VAPID_PUBLIC_KEY: "BPublicKeyUji_-123",
  VAPID_PRIVATE_KEY: "privateKeyUji_-456",
  VAPID_SUBJECT: "mailto:admin@gema.example.id",
};

test("push is disabled without VAPID keys", () => {
  const config = loadConfig(validEnv());
  assert.equal(config.push.enabled, false);
});

test("push is enabled with all three VAPID values", () => {
  const config = loadConfig(validEnv(VAPID));
  assert.equal(config.push.enabled, true);
  assert.equal(config.push.publicKey, VAPID.VAPID_PUBLIC_KEY);
  assert.equal(config.push.privateKey, VAPID.VAPID_PRIVATE_KEY);
  assert.equal(config.push.subject, VAPID.VAPID_SUBJECT);
});

test("loadConfig requires all three VAPID values together", () => {
  assert.throws(() => loadConfig(validEnv({ VAPID_PUBLIC_KEY: VAPID.VAPID_PUBLIC_KEY })), /VAPID/);
  assert.throws(
    () => loadConfig(validEnv({ ...VAPID, VAPID_SUBJECT: "" })),
    (err) => /VAPID/.test(err.message) && !err.message.includes(VAPID.VAPID_PRIVATE_KEY),
  );
});

test("VAPID_SUBJECT must be mailto: or https:", () => {
  assert.throws(() => loadConfig(validEnv({ ...VAPID, VAPID_SUBJECT: "admin@gema.example.id" })), /VAPID_SUBJECT/);
  assert.doesNotThrow(() => loadConfig(validEnv({ ...VAPID, VAPID_SUBJECT: "https://gema.example.id" })));
});

test("notify radii default to 100, 300, 25 and accept overrides", () => {
  assert.deepEqual(loadConfig(validEnv()).push.radiusKm, { earthquake: 100, tsunami: 300, groundMovement: 25 });
  const config = loadConfig(
    validEnv({ NOTIFY_EARTHQUAKE_RADIUS_KM: "150", NOTIFY_TSUNAMI_RADIUS_KM: "500", NOTIFY_GROUND_MOVEMENT_RADIUS_KM: "10" }),
  );
  assert.deepEqual(config.push.radiusKm, { earthquake: 150, tsunami: 500, groundMovement: 10 });
  assert.throws(() => loadConfig(validEnv({ NOTIFY_EARTHQUAKE_RADIUS_KM: "0" })), /NOTIFY_EARTHQUAKE_RADIUS_KM/);
});

test("MAGMA rate-limit and poller settings parse defaults and overrides", () => {
  const defaults = loadConfig(validEnv());
  assert.equal(defaults.magma.pollerEnabled, true);
  assert.equal(defaults.magma.pollIntervalScale, 1);
  assert.equal(defaults.magma.maxPerMinute, 50);
  assert.equal(defaults.magma.dailySoftLimit, 4000);
  assert.equal(defaults.magma.dailyHardLimit, 4800);

  const custom = loadConfig(
    validEnv({
      MAGMA_POLLER_ENABLE: "0",
      MAGMA_POLL_INTERVAL_SCALE: "3",
      MAGMA_MAX_PER_MINUTE: "20",
      MAGMA_DAILY_SOFT_LIMIT: "1500",
      MAGMA_DAILY_HARD_LIMIT: "1200",
    }),
  );
  assert.equal(custom.magma.pollerEnabled, false);
  assert.equal(custom.magma.pollIntervalScale, 3);
  assert.equal(custom.magma.maxPerMinute, 20);
  assert.equal(custom.magma.dailySoftLimit, 1200);
  assert.equal(custom.magma.dailyHardLimit, 1200);
});

// --- Deploy (Render + Aiven) ---
const { resolveDatabaseSsl } = require("../api/config/env.config");

const CA_PEM = "-----BEGIN CERTIFICATE-----\nMIIBuji\n-----END CERTIFICATE-----";

test("loadConfig uses Render's PORT when APP_PORT is not set", () => {
  assert.equal(loadConfig(validEnv({ APP_PORT: undefined, PORT: "10000" })).app.port, 10000);
});

test("loadConfig prefers APP_PORT over PORT", () => {
  assert.equal(loadConfig(validEnv({ APP_PORT: "8084", PORT: "10000" })).app.port, 8084);
});

test("loadConfig falls back to port 8084 without APP_PORT and PORT", () => {
  assert.equal(loadConfig(validEnv({ APP_PORT: undefined })).app.port, 8084);
});

test("resolveDatabaseSsl verifies the server with DATABASE_SSL_CA", () => {
  assert.deepEqual(resolveDatabaseSsl({ DATABASE_SSL_CA: CA_PEM }), { ca: CA_PEM, rejectUnauthorized: true });
});

test("resolveDatabaseSsl accepts a CA pasted on one line with \\n", () => {
  const oneLine = CA_PEM.replace(/\n/g, "\\n");
  assert.equal(resolveDatabaseSsl({ DATABASE_SSL_CA: oneLine }).ca, CA_PEM);
});

test("resolveDatabaseSsl keeps verifying with a CA even if DATABASE_SSL_REJECT_UNAUTHORIZED=0", () => {
  const ssl = resolveDatabaseSsl({ DATABASE_SSL_CA: CA_PEM, DATABASE_SSL_REJECT_UNAUTHORIZED: "0" });
  assert.equal(ssl.rejectUnauthorized, true);
});

test("resolveDatabaseSsl rejects a DATABASE_SSL_CA that is not a PEM certificate", () => {
  assert.throws(() => resolveDatabaseSsl({ DATABASE_SSL_CA: "bukan-sertifikat" }), (err) => {
    assert.match(err.message, /DATABASE_SSL_CA/);
    assert.doesNotMatch(err.message, /bukan-sertifikat/);
    return true;
  });
});

test("resolveDatabaseSsl keeps the URL's ssl-mode and DATABASE_SSL behavior without a CA", () => {
  assert.equal(resolveDatabaseSsl({}), undefined);
  assert.deepEqual(resolveDatabaseSsl({}, { rejectUnauthorized: true }), { rejectUnauthorized: true });
  assert.deepEqual(resolveDatabaseSsl({ DATABASE_SSL: "1" }), { rejectUnauthorized: true });
  assert.deepEqual(
    resolveDatabaseSsl({ DATABASE_SSL: "true", DATABASE_SSL_REJECT_UNAUTHORIZED: "0" }),
    { rejectUnauthorized: false },
  );
});

test("resolveDatabaseSsl applies the CA when the URL has ssl-mode=REQUIRED", () => {
  assert.deepEqual(
    resolveDatabaseSsl({ DATABASE_SSL_CA: CA_PEM }, { rejectUnauthorized: true }),
    { ca: CA_PEM, rejectUnauthorized: true },
  );
});
