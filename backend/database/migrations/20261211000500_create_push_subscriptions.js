// Alamat Web Push warga (PushSubscription dari browser) + lokasi dan zona resmi saat berlangganan.
// Satu baris per alamat push (endpoint_hash unik); koordinat dibulatkan 2 desimal (±1 km).
exports.up = (knex) =>
  knex.schema.createTable("push_subscriptions", (t) => {
    t.increments("id");
    t.integer("user_id").unsigned().notNullable().references("id").inTable("users").onDelete("CASCADE");
    t.text("endpoint").notNullable();
    t.specificType("endpoint_hash", "char(64)").notNullable().unique();
    t.string("p256dh", 255).notNullable();
    t.string("auth", 255).notNullable();
    t.decimal("lat", 5, 2).notNullable();
    t.decimal("lng", 5, 2).notNullable();
    t.string("province", 120);
    t.string("regency", 120);
    t.string("volcano_krb", 120);
    t.tinyint("volcano_krb_level");
    t.boolean("in_tsunami_zone").notNullable().defaultTo(false);
    t.datetime("created_at").notNullable();
    t.datetime("updated_at").notNullable();
  });

exports.down = (knex) => knex.schema.dropTableIfExists("push_subscriptions");
