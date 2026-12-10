// Akun demo untuk juri & tim (sama dengan README frontend bagian 5). Password ini PUBLIK:
// jangan pakai akun demo untuk data asli.
// Aman dijalankan berulang: akun demo di-upsert berdasarkan email, user lain tidak disentuh.
const bcrypt = require("bcryptjs");

const DEMO_USERS = [
  { name: "Warga Demo", email: "warga@demo.id", password: "warga123", role: "warga" },
  { name: "Relawan Demo", email: "relawan@demo.id", password: "relawan123", role: "relawan" },
];

exports.seed = async (knex) => {
  const rows = await Promise.all(
    DEMO_USERS.map(async ({ password, ...user }) => ({
      ...user,
      password_hash: await bcrypt.hash(password, 10),
      // Relawan demo langsung terverifikasi agar semua fitur relawan bisa didemokan.
      is_verified: true,
    })),
  );

  await knex("users").insert(rows).onConflict("email").merge(["name", "password_hash", "role", "is_verified"]);
};
