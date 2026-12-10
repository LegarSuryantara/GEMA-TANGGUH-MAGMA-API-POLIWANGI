// Catatan kirim per (kejadian, alamat push): satu alamat tidak pernah menerima kejadian yang sama
// dua kali; gagal sementara dicoba ulang (attempts).
exports.up = (knex) =>
  knex.schema.createTable("push_deliveries", (t) => {
    t.increments("id");
    t.integer("event_id").unsigned().notNullable().references("id").inTable("magma_events").onDelete("CASCADE");
    t.integer("subscription_id").unsigned().notNullable()
      .references("id").inTable("push_subscriptions").onDelete("CASCADE");
    t.enu("status", ["pending", "sent", "failed"]).notNullable();
    t.tinyint("attempts").unsigned().notNullable().defaultTo(0);
    t.smallint("last_status");
    t.datetime("updated_at").notNullable();
    t.unique(["event_id", "subscription_id"]);
  });

exports.down = (knex) => knex.schema.dropTableIfExists("push_deliveries");
