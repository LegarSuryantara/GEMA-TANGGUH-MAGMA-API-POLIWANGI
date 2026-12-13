exports.up = async (knex) => {
  await knex.schema.createTable("sos_requests", (table) => {
    table.increments("id").primary();
    table.string("client_token", 64).notNullable().unique();
    table.integer("user_id").unsigned().nullable().references("id").inTable("users").onDelete("SET NULL");
    table.text("name_enc").notNullable();
    table.text("address_enc").nullable();
    table.decimal("lat", 9, 6).notNullable();
    table.decimal("lng", 9, 6).notNullable();
    table.json("tags").notNullable();
    table.string("people_count", 80).nullable();
    table.enum("status", ["menunggu", "terverifikasi", "terjemput", "dibatalkan"]).notNullable().defaultTo("menunggu");
    table.integer("handled_by").unsigned().nullable().references("id").inTable("users").onDelete("SET NULL");
    table.timestamps(true, true);
    table.index(["status", "created_at"]);
  });
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists("sos_requests");
};
