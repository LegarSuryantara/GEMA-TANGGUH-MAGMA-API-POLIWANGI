// Snapshot terakhir setiap sumber MAGMA (satu baris per sumber, diisi pemantau latar belakang).
// payload = JSON hasil mapping (bentuk ringkas). fetched_at = kapan backend mengambil dari MAGMA.
exports.up = (knex) =>
  knex.schema.createTable("magma_cache", (t) => {
    t.string("key", 64).primary();
    t.text("payload", "longtext").notNullable();
    t.datetime("fetched_at").notNullable();
  });

exports.down = (knex) => knex.schema.dropTableIfExists("magma_cache");
