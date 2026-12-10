// Token Bearer MAGMA (selalu satu baris, id = 1). Disimpan terenkripsi agar server bisa
// restart tanpa login ulang. login_blocked_until menjaga batas login MAGMA (1x/jam)
// tetap berlaku walau server restart.
exports.up = (knex) =>
  knex.schema.createTable("magma_token", (t) => {
    t.tinyint("id").unsigned().primary();
    t.text("token_enc");
    t.datetime("expired_at");
    t.datetime("obtained_at");
    t.datetime("login_blocked_until");
  });

exports.down = (knex) => knex.schema.dropTableIfExists("magma_token");
