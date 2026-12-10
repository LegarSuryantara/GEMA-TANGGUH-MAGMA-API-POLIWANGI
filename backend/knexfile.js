// Konfigurasi Knex untuk CLI (migrate/seed) dan aplikasi.
// Koneksi diambil dari DATABASE_URL di .env — lihat .env.example.
require("dotenv").config({ quiet: true });
const { parseDatabaseUrl } = require("./api/config/env.config");

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL belum diisi di .env (lihat .env.example)");
}
const db = parseDatabaseUrl(process.env.DATABASE_URL);

const base = {
  client: "mysql2",
  connection: {
    ...db,
    charset: "utf8mb4",
    // Simpan & baca DATETIME sebagai UTC agar tidak tergeser zona waktu server.
    timezone: "Z",
    dateStrings: false,
  },
  pool: {
    min: 0,
    max: 10,
    // Samakan zona waktu sesi DB ke UTC (cocok dengan timezone "Z" di atas).
    afterCreate: (connection, done) => connection.query("SET time_zone = '+00:00'", (err) => done(err, connection)),
  },
  migrations: {
    directory: "./database/migrations",
    tableName: "knex_migrations",
  },
  seeds: {
    directory: "./database/seeds",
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
