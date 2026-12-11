// Konfigurasi Knex untuk CLI (migrate/seed) dan aplikasi.
// Koneksi diambil dari DATABASE_URL di .env — lihat .env.example.
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });
const { parseDatabaseUrl } = require("./api/config/env.config");

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL belum diisi di .env (lihat .env.example)");
}
const db = parseDatabaseUrl(process.env.DATABASE_URL);
const forceSsl = process.env.DATABASE_SSL === "1" || process.env.DATABASE_SSL === "true";
const sslConfig =
  db.ssl ||
  (forceSsl ? { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "0" } : undefined);

const base = {
  client: "mysql2",
  // Pesan error Knex hanya memuat SQL dengan "?" (tanpa nilai): alamat push, kunci, dan data pribadi
  // tidak ikut tertulis ke log saat query gagal.
  compileSqlOnError: false,
  connection: {
    ...db,
    ...(sslConfig ? { ssl: sslConfig } : {}),
    charset: "utf8mb4",
    // Simpan & baca DATETIME sebagai UTC agar tidak tergeser zona waktu server.
    timezone: "Z",
    dateStrings: false,
  },
  pool: {
    min: 0,
    max: 10,
    // Samakan zona waktu sesi DB ke UTC + aktifkan STRICT_TRANS_TABLES (penting bila memakai XAMPP MariaDB).
    afterCreate: (connection, done) =>
      connection.query(
        "SET time_zone = '+00:00', sql_mode = CONCAT_WS(',', @@SESSION.sql_mode, 'STRICT_TRANS_TABLES')",
        (err) => done(err, connection),
      ),
  },
  migrations: {
    directory: path.join(__dirname, "database", "migrations"),
    tableName: "knex_migrations",
  },
  seeds: {
    directory: path.join(__dirname, "database", "seeds"),
  },
};

module.exports = {
  development: base,
  production: base,
  test: {
    ...base,
    connection: {
      ...base.connection,
      // DATABASE_URL_TEST opsional; tanpa itu pakai DB yang sama dengan akhiran _test.
      ...(process.env.DATABASE_URL_TEST
        ? parseDatabaseUrl(process.env.DATABASE_URL_TEST)
        : { database: `${db.database}_test` }),
    },
  },
};
