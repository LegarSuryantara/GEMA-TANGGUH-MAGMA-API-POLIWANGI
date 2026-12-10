// Kejadian baru yang terdeteksi pemantau (sumber notifikasi di tugas berikutnya).
// Unik (type, ref): pemantau yang berjalan ulang tidak menggandakan kejadian.
exports.up = (knex) =>
  knex.schema.createTable("magma_events", (t) => {
    t.increments("id");
    t.enu("type", ["LEVEL_CHANGED", "NEW_ERUPTION", "NEW_VONA", "NEW_EARTHQUAKE", "NEW_GROUND_MOVEMENT"]).notNullable();
    t.string("ref", 191).notNullable();
    t.string("volcano_code", 8);
    t.tinyint("level_from");
    t.tinyint("level_to");
    t.boolean("tsunami_potential").notNullable().defaultTo(false);
    t.text("title"); // judul resmi MAGMA disimpan utuh
    t.datetime("occurred_at");
    t.datetime("detected_at").notNullable();
    t.json("payload");
    t.unique(["type", "ref"]);
    t.index("detected_at");
  });

exports.down = (knex) => knex.schema.dropTableIfExists("magma_events");
