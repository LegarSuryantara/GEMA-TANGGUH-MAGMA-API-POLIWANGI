// Akun pengguna. role mengikuti frontend: warga | relawan.
// is_verified: relawan baru menunggu verifikasi relawan lain (VOLUNTEER_REQUIRE_VERIFICATION).
// village_id ditambahkan lewat migrasi tersendiri setelah tabel villages ada.
exports.up = (knex) =>
  knex.schema.createTable("users", (t) => {
    t.increments("id").primary();
    t.string("name", 120).notNullable();
    t.string("email", 191).notNullable().unique();
    t.string("password_hash", 100).notNullable();
    t.enu("role", ["warga", "relawan"]).notNullable().defaultTo("warga");
    t.boolean("is_verified").notNullable().defaultTo(false);
    t.string("phone", 30);
    t.string("region", 120);
    t.datetime("last_login_at");
    t.timestamps({ useTimestamps: true, defaultToNow: true });
  });

exports.down = (knex) => knex.schema.dropTableIfExists("users");
