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

  const conn = await mysql.createConnection({ host: server.host, port: server.port, user: server.user, password: server.password });
  try {
    await conn.query("CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci", [database]);
  } finally {
    await conn.end();
  }

  const db = createDb("test");
  await db.migrate.latest();
  return db;
}

async function truncateTables(db) {
  await db("users").truncate();
  await db("magma_token").truncate();
  await db("magma_cache").truncate();
  await db("magma_events").truncate();
}

module.exports = { setupTestDb, truncateTables, assertTestDatabase };
