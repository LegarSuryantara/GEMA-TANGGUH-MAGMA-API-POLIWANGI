// Kejadian yang sudah selesai diproses pengirim notifikasi (null = belum).
exports.up = (knex) =>
  knex.schema.alterTable("magma_events", (t) => {
    t.datetime("notified_at");
    t.index("notified_at");
  });

exports.down = (knex) =>
  knex.schema.alterTable("magma_events", (t) => {
    t.dropIndex("notified_at");
    t.dropColumn("notified_at");
  });
