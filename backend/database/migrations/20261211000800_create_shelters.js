// Titik kumpul / posko evakuasi desa (Destana).
exports.up = (knex) =>
  knex.schema.createTable("shelters", (t) => {
    t.increments("id").primary();
    t.string("code", 40).unique();
    t.string("name", 120).notNullable();
    t.integer("capacity").unsigned().notNullable();
    t.integer("occupied").unsigned().notNullable().defaultTo(0);
    t.enu("status", ["Aktif", "Siaga", "Penuh", "Tutup"]).notNullable().defaultTo("Siaga");
    t.enu("icon", ["tent", "school"]).notNullable().defaultTo("tent");
    t.decimal("lat", 9, 6).notNullable();
    t.decimal("lng", 9, 6).notNullable();
    t.integer("created_by").unsigned().references("id").inTable("users").onDelete("SET NULL");
    t.timestamps({ useTimestamps: true, defaultToNow: true });
  });

exports.down = (knex) => knex.schema.dropTableIfExists("shelters");
