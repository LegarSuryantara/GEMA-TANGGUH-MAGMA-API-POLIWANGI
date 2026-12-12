// Laporan hambatan lapangan dari warga (layer terpisah dari data resmi PVMBG).
// client_event_id unik agar sinkronisasi antrean luring (offline batch sync) idempoten.
exports.up = (knex) =>
  knex.schema.createTable("field_reports", (t) => {
    t.increments("id").primary();
    t.string("client_event_id", 64).notNullable().unique();
    t.integer("user_id").unsigned().notNullable().references("id").inTable("users").onDelete("CASCADE");
    t.string("type", 80).notNullable();
    t.string("location", 160).notNullable();
    t.string("description", 500);
    t.decimal("lat", 9, 6).notNullable();
    t.decimal("lng", 9, 6).notNullable();
    t.string("photo_file", 120);
    t.boolean("verified").notNullable().defaultTo(false);
    t.integer("verified_by").unsigned().references("id").inTable("users").onDelete("SET NULL");
    t.datetime("verified_at");
    t.datetime("reported_at").notNullable();
    t.timestamps({ useTimestamps: true, defaultToNow: true });
    t.index(["verified", "reported_at"]);
  });

exports.down = (knex) => knex.schema.dropTableIfExists("field_reports");
