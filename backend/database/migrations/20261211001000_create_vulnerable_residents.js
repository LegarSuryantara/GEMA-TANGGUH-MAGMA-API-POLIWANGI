// Kelompok rentan desa (Destana Action Board).
// Nama & alamat disimpan terenkripsi (AES-256-GCM bila APP_DATA_KEY aktif) sesuai perlindungan data pribadi.
exports.up = (knex) =>
  knex.schema.createTable("vulnerable_residents", (t) => {
    t.increments("id").primary();
    t.text("name_enc").notNullable();
    t.text("address_enc").notNullable();
    t.decimal("lat", 9, 6).notNullable();
    t.decimal("lng", 9, 6).notNullable();
    t.string("krb_zone", 80).notNullable().defaultTo("Zona KRB II (PVMBG)");
    t.json("tags").notNullable();
    t.enu("status", ["pending", "in_progress", "done"]).notNullable().defaultTo("pending");
    t.integer("shelter_id").unsigned().references("id").inTable("shelters").onDelete("SET NULL");
    t.integer("created_by").unsigned().references("id").inTable("users").onDelete("SET NULL");
    t.timestamps({ useTimestamps: true, defaultToNow: true });
    t.index("status");
  });

exports.down = (knex) => knex.schema.dropTableIfExists("vulnerable_residents");
