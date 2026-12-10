// Instance Knex untuk aplikasi. Konfigurasi koneksi ada di knexfile.js (DATABASE_URL).
const knex = require("knex");

function createDb(environment = process.env.NODE_ENV || "development") {
  const config = require("../../knexfile")[environment];
  if (!config) throw new Error(`Tidak ada konfigurasi knexfile untuk environment "${environment}"`);
  return knex(config);
}

module.exports = { createDb };
