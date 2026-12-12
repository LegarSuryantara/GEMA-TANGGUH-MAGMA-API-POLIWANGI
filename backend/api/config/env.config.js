// Membaca & memvalidasi variabel lingkungan (.env). Template: backend/.env.example.
// Pesan error sengaja hanya menyebut NAMA variabel, tidak pernah nilainya,
// supaya rahasia tidak bocor ke log.
const Joi = require("joi");

const optionalWhenFixture = Joi.when("MAGMA_MODE", {
  is: "live",
  then: Joi.string().required(),
  otherwise: Joi.string().allow(""),
});

const schema = Joi.object({
  NODE_ENV: Joi.string().valid("development", "production", "test").default("development"),
  APP_PORT: Joi.number().port().default(8084),
  APP_CORS_ORIGINS: Joi.string().allow("").default(""),
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRE: Joi.number().integer().positive().default(3600),
  DATABASE_URL: Joi.string().uri({ scheme: ["mysql"] }).required(),
  DATABASE_SSL: Joi.boolean().truthy("1").falsy("0").default(false),
  DATABASE_SSL_REJECT_UNAUTHORIZED: Joi.boolean().truthy("1").falsy("0").default(true),
  APP_UPLOAD_DIR: Joi.string().trim().min(1).max(200).default("uploads"),
  MAGMA_MODE: Joi.string().valid("fixture", "live").default("fixture"),
  MAGMA_BASE_URL: Joi.string().uri({ scheme: ["https", "http"] }).required(),
  MAGMA_APP_ID: optionalWhenFixture,
  MAGMA_SECRET_KEY: optionalWhenFixture,
  // Token MAGMA yang sudah didapat sebelumnya (opsional): dipakai tanpa login.
  MAGMA_TOKEN: Joi.string().allow("").default(""),
  MAGMA_POLLER_ENABLE: Joi.boolean().truthy("1").falsy("0").default(true),
  MAGMA_POLL_INTERVAL_SCALE: Joi.number().min(1).max(24).default(1),
  MAGMA_MAX_PER_MINUTE: Joi.number().integer().min(1).max(60).default(50),
  MAGMA_DAILY_SOFT_LIMIT: Joi.number().integer().min(1).max(5000).default(4000),
  MAGMA_DAILY_HARD_LIMIT: Joi.number().integer().min(1).max(5000).default(4800),
  // Kunci AES-256-GCM (64 hex) untuk token MAGMA & data pribadi. Wajib di mode live.
  APP_DATA_KEY: Joi.when("MAGMA_MODE", {
    is: "live",
    then: Joi.string().pattern(/^[0-9a-fA-F]{64}$/).required(),
    otherwise: Joi.string().pattern(/^[0-9a-fA-F]{64}$/).allow("").default(""),
  }).messages({ "string.pattern.base": "APP_DATA_KEY harus 64 karakter hex" }),
  VOLUNTEER_REQUIRE_VERIFICATION: Joi.boolean().truthy("1").falsy("0").default(true),
  // Web Push (VAPID), gratis. Opsional, tapi ketiganya diisi bersamaan. Buat dengan: npm run vapid
  VAPID_PUBLIC_KEY: Joi.string().pattern(/^[A-Za-z0-9_-]+$/).allow("").default(""),
  VAPID_PRIVATE_KEY: Joi.string().pattern(/^[A-Za-z0-9_-]+$/).allow("").default(""),
  VAPID_SUBJECT: Joi.string().pattern(/^(mailto:\S+|https:\/\/\S+)$/).allow("").default("")
    .messages({ "string.pattern.base": "VAPID_SUBJECT harus diawali mailto: atau https://" }),
  // Jarak (km) penyaring penerima notifikasi.
  NOTIFY_EARTHQUAKE_RADIUS_KM: Joi.number().positive().default(100),
  NOTIFY_TSUNAMI_RADIUS_KM: Joi.number().positive().default(300),
  NOTIFY_GROUND_MOVEMENT_RADIUS_KM: Joi.number().positive().default(25),
}).unknown(true);

const VAPID_KEYS = ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"];

function loadConfig(env = process.env) {
  // Render (dan hosting sejenis) memberi port lewat PORT; APP_PORT tetap diutamakan bila diisi.
  const input = env.APP_PORT === undefined || env.APP_PORT === "" ? { ...env, APP_PORT: env.PORT } : env;
  const { value, error } = schema.validate(input, { abortEarly: false });
  if (error) {
    // Error baru tanpa error.details / _original (keduanya memuat nilai rahasia).
    const problems = error.details.map((d) => `- ${d.message}`).join("\n");
    throw new Error(`Konfigurasi .env tidak valid:\n${problems}`);
  }
  const vapidFilled = VAPID_KEYS.filter((key) => value[key] !== "");
  if (vapidFilled.length > 0 && vapidFilled.length < VAPID_KEYS.length) {
    throw new Error(`Konfigurasi .env tidak valid:\n- ${VAPID_KEYS.join(", ")} harus diisi bersamaan`);
  }

  return {
    env: value.NODE_ENV,
    isProduction: value.NODE_ENV === "production",
    app: {
      port: value.APP_PORT,
      corsOrigins: value.APP_CORS_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean),
      uploadDir: value.APP_UPLOAD_DIR,
    },
    jwt: { secret: value.JWT_SECRET, expiresIn: value.JWT_EXPIRE },
    database: {
      url: value.DATABASE_URL,
      ssl: value.DATABASE_SSL ? { rejectUnauthorized: value.DATABASE_SSL_REJECT_UNAUTHORIZED } : null,
    },
    volunteerRequireVerification: value.VOLUNTEER_REQUIRE_VERIFICATION,
    dataKey: value.APP_DATA_KEY,
    magma: {
      mode: value.MAGMA_MODE,
      baseUrl: value.MAGMA_BASE_URL,
      appId: value.MAGMA_APP_ID,
      secretKey: value.MAGMA_SECRET_KEY,
      token: value.MAGMA_TOKEN,
      pollerEnabled: value.MAGMA_POLLER_ENABLE,
      pollIntervalScale: value.MAGMA_POLL_INTERVAL_SCALE,
      maxPerMinute: value.MAGMA_MAX_PER_MINUTE,
      dailySoftLimit: Math.min(value.MAGMA_DAILY_SOFT_LIMIT, value.MAGMA_DAILY_HARD_LIMIT),
      dailyHardLimit: value.MAGMA_DAILY_HARD_LIMIT,
    },
    push: {
      enabled: vapidFilled.length === VAPID_KEYS.length,
      publicKey: value.VAPID_PUBLIC_KEY,
      privateKey: value.VAPID_PRIVATE_KEY,
      subject: value.VAPID_SUBJECT,
      radiusKm: {
        earthquake: value.NOTIFY_EARTHQUAKE_RADIUS_KM,
        tsunami: value.NOTIFY_TSUNAMI_RADIUS_KM,
        groundMovement: value.NOTIFY_GROUND_MOVEMENT_RADIUS_KM,
      },
    },
  };
}

// mysql://user:password@host:port/database → objek koneksi Knex.
// User/password yang mengandung karakter khusus harus di-URL-encode (mis. @ → %40).
function parseDatabaseUrl(databaseUrl) {
  let url;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error("DATABASE_URL bukan URL yang valid (format: mysql://user:password@host:3306/database)");
  }
  const parsed = {
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
  };
  const sslParam = (url.searchParams.get("ssl-mode") || url.searchParams.get("ssl") || "").toUpperCase();
  if (sslParam && sslParam !== "DISABLED" && sslParam !== "0" && sslParam !== "FALSE") {
    parsed.ssl = {
      rejectUnauthorized: sslParam !== "REQUIRED_NO_VERIFY" && process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "0",
    };
  }
  return parsed;
}

// Opsi TLS koneksi MySQL. DATABASE_SSL_CA = isi sertifikat CA (PEM) dari database cloud
// (mis. Aiven: "CA certificate"); dengan CA, sertifikat server selalu diverifikasi.
// Tanpa CA: ikut ssl-mode di DATABASE_URL (urlSsl) atau DATABASE_SSL=1.
function resolveDatabaseSsl(env = process.env, urlSsl = undefined) {
  // Boleh ditempel satu baris dengan "\n" (kolom env satu baris di beberapa hosting).
  const ca = (env.DATABASE_SSL_CA || "").trim().replace(/\\n/g, "\n");
  if (ca) {
    if (!ca.includes("-----BEGIN CERTIFICATE-----")) {
      throw new Error("DATABASE_SSL_CA harus berisi sertifikat PEM (diawali -----BEGIN CERTIFICATE-----)");
    }
    return { ca, rejectUnauthorized: true };
  }
  if (urlSsl) return urlSsl;
  const forceSsl = env.DATABASE_SSL === "1" || env.DATABASE_SSL === "true";
  return forceSsl ? { rejectUnauthorized: env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "0" } : undefined;
}

module.exports = { loadConfig, parseDatabaseUrl, resolveDatabaseSsl };
