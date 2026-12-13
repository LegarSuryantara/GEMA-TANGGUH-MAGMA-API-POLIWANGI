// Database khusus tes: <nama DB di DATABASE_URL>_test (lihat knexfile.js, env "test").
// Butuh .env berisi DATABASE_URL dan MySQL yang sedang berjalan.
const mysql = require("mysql2/promise");
const { createDb } = require("../../api/config/database.config");

// Tes mengosongkan tabel: tolak DB apa pun yang bukan *_test (mis. DATABASE_URL_TEST salah isi).
function assertTestDatabase(database) {
  if (!String(database).endsWith("_test")) {
    throw new Error(`Database tes harus berakhiran _test, bukan "${database}". Periksa DATABASE_URL_TEST.`);
  }
}

async function setupTestDb() {
  const { connection } = require("../../knexfile").test;
  const { database, ...server } = connection;
  assertTestDatabase(database);

  const conn = await mysql.createConnection({
    host: server.host,
    port: server.port,
    user: server.user,
    password: server.password,
    ...(server.ssl ? { ssl: server.ssl } : {}),
  });
  try {
    await conn.query("CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci", [database]);
  } finally {
    await conn.end();
  }

  const db = createDb("test");
  await db.migrate.latest();
  return db;
}

// TRUNCATE ditolak MySQL untuk tabel yang dirujuk foreign key: matikan pemeriksaan FK di satu
// koneksi (transaksi) selama pengosongan.
const TABLES = [
  "sos_requests",
  "logistics",
  "vulnerable_residents",
  "field_reports",
  "shelters",
  "push_deliveries",
  "push_subscriptions",
  "users",
  "magma_token",
  "magma_cache",
  "magma_events",
];

async function truncateTables(db) {
  await db.transaction(async (trx) => {
    await trx.raw("SET FOREIGN_KEY_CHECKS = 0");
    try {
      for (const table of TABLES) await trx(table).truncate();
    } finally {
      await trx.raw("SET FOREIGN_KEY_CHECKS = 1");
    }
  });
}

module.exports = { setupTestDb, truncateTables, assertTestDatabase };
