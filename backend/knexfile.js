// Konfigurasi Knex untuk CLI (migrate/seed) dan aplikasi.
// Semua nilai koneksi diambil dari .env — lihat default.env.
require("dotenv").config({ quiet: true });

const base = {
  client: "mysql2",
  connection: {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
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
      database: process.env.DB_DATABASE_TEST || `${process.env.DB_DATABASE}_test`,
    },
  },
};
