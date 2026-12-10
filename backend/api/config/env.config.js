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
  MAGMA_MODE: Joi.string().valid("fixture", "live").default("fixture"),
  MAGMA_BASE_URL: Joi.string().uri({ scheme: ["https", "http"] }).required(),
  MAGMA_APP_ID: optionalWhenFixture,
  MAGMA_SECRET_KEY: optionalWhenFixture,
  // Token MAGMA yang sudah didapat sebelumnya (opsional): dipakai tanpa login.
  MAGMA_TOKEN: Joi.string().allow("").default(""),
  // Kunci AES-256-GCM (64 hex) untuk token MAGMA & data pribadi. Wajib di mode live.
  APP_DATA_KEY: Joi.when("MAGMA_MODE", {
    is: "live",
    then: Joi.string().pattern(/^[0-9a-fA-F]{64}$/).required(),
    otherwise: Joi.string().pattern(/^[0-9a-fA-F]{64}$/).allow("").default(""),
  }).messages({ "string.pattern.base": "APP_DATA_KEY harus 64 karakter hex" }),
  VOLUNTEER_REQUIRE_VERIFICATION: Joi.boolean().truthy("1").falsy("0").default(true),
}).unknown(true);

function loadConfig(env = process.env) {
  const { value, error } = schema.validate(env, { abortEarly: false });
  if (error) {
    // Error baru tanpa error.details / _original (keduanya memuat nilai rahasia).
    const problems = error.details.map((d) => `- ${d.message}`).join("\n");
    throw new Error(`Konfigurasi .env tidak valid:\n${problems}`);
  }

  return {
    env: value.NODE_ENV,
    isProduction: value.NODE_ENV === "production",
    app: {
      port: value.APP_PORT,
      corsOrigins: value.APP_CORS_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean),
    },
    jwt: { secret: value.JWT_SECRET, expiresIn: value.JWT_EXPIRE },
    database: { url: value.DATABASE_URL },
    volunteerRequireVerification: value.VOLUNTEER_REQUIRE_VERIFICATION,
    dataKey: value.APP_DATA_KEY,
    magma: {
      mode: value.MAGMA_MODE,
      baseUrl: value.MAGMA_BASE_URL,
      appId: value.MAGMA_APP_ID,
      secretKey: value.MAGMA_SECRET_KEY,
      token: value.MAGMA_TOKEN,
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
  return {
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
  };
}

module.exports = { loadConfig, parseDatabaseUrl };
