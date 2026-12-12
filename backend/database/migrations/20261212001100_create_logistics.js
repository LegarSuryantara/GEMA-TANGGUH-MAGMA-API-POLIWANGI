// Tabel logistik & armada siaga posko Destana.
exports.up = (knex) =>
  knex.schema.createTable("logistics", (t) => {
    t.increments("id").primary();
    t.string("name", 120).notNullable();
    t.integer("available").unsigned().notNullable().defaultTo(0);
    t.integer("target").unsigned().notNullable().defaultTo(1);
    t.string("unit", 30).notNullable().defaultTo("unit");
    t.string("tone", 20).notNullable().defaultTo("green");
    t.boolean("is_fleet").notNullable().defaultTo(false);
    t.integer("updated_by").unsigned().references("id").inTable("users").onDelete("SET NULL");
    t.timestamps({ useTimestamps: true, defaultToNow: true });
    t.index("is_fleet");
  });

exports.down = (knex) => knex.schema.dropTableIfExists("logistics");
