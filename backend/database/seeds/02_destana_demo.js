// Seeder data demo operasional Destana Desa Sumberarum (lereng Gunung Raung).
// Aman dijalankan berulang (idempoten) dan selaras dengan skema tabel:
// users, shelters, vulnerable_residents, field_reports.
const bcrypt = require("bcryptjs");

const DEMO_DESA_USERS = [
  {
    name: "Warga Sumberarum",
    email: "warga@desa.id",
    password: "warga123",
    role: "warga",
    region: "Desa Sumberarum",
  },
  {
    name: "Relawan Destana Sumberarum",
    email: "relawan@desa.id",
    password: "relawan123",
    role: "relawan",
    region: "Desa Sumberarum",
  },
];

const DEMO_SHELTERS = [
  {
    code: "balai-desa",
    name: "Balai Desa",
    occupied: 42,
    capacity: 150,
    status: "Aktif",
    icon: "tent",
    lat: -8.158,
    lng: 114.021,
  },
  {
    code: "sdn-2",
    name: "SDN 2",
    occupied: 18,
    capacity: 100,
    status: "Siaga",
    icon: "school",
    lat: -8.164,
    lng: 114.024,
  },
];

const DEMO_RESIDENTS = [
  {
    name_enc: "Mbah Suyati",
    address_enc: "Dusun Krajan RT 01/02",
    lat: -8.151,
    lng: 114.025,
    tags: JSON.stringify(["Lansia", "Kursi Roda"]),
    krb_zone: "Zona KRB III (PVMBG)",
    status: "pending",
  },
  {
    name_enc: "Ibu Rina",
    address_enc: "Dusun Sumberarum RT 03/01",
    lat: -8.156,
    lng: 114.02,
    tags: JSON.stringify(["Ibu Hamil"]),
    krb_zone: "Zona KRB II (PVMBG)",
    status: "in_progress",
  },
  {
    name_enc: "Pak Karno",
    address_enc: "Dusun Krajan RT 04/02",
    lat: -8.166,
    lng: 114.014,
    tags: JSON.stringify(["Disabilitas"]),
    krb_zone: "Zona KRB I (PVMBG)",
    status: "pending",
  },
];

const DEMO_REPORTS = [
  {
    client_event_id: "seed-report-retakan-001",
    type: "Retakan Tanah",
    description: "Retakan sepanjang ±3 meter di bahu jalan dusun setelah hujan deras.",
    location: "RT 03 / RW 01",
    lat: -8.164,
    lng: 114.0155,
    verified: false,
  },
];

exports.seed = async (knex) => {
  const now = new Date();

  const userRows = await Promise.all(
    DEMO_DESA_USERS.map(async ({ password, ...user }) => ({
      ...user,
      password_hash: await bcrypt.hash(password, 10),
      is_verified: true,
    })),
  );

  await knex("users")
    .insert(userRows)
    .onConflict("email")
    .merge(["name", "password_hash", "role", "is_verified", "region"]);

  const seededUsers = await knex("users")
    .whereIn("email", ["warga@desa.id", "relawan@desa.id"])
    .select("id", "email");
  const userByEmail = Object.fromEntries(seededUsers.map((u) => [u.email, u.id]));
  const relawanId = userByEmail["relawan@desa.id"] ?? null;
  const wargaId = userByEmail["warga@desa.id"] ?? relawanId;

  await knex("shelters")
    .insert(
      DEMO_SHELTERS.map((shelter) => ({
        ...shelter,
        created_by: relawanId,
        created_at: now,
        updated_at: now,
      })),
    )
    .onConflict("code")
    .merge(["name", "occupied", "capacity", "status", "icon", "lat", "lng", "updated_at"]);

  const existingResidents = await knex("vulnerable_residents").count({ count: "*" }).first();
  if (Number(existingResidents?.count ?? 0) === 0) {
    await knex("vulnerable_residents").insert(
      DEMO_RESIDENTS.map((resident) => ({
        ...resident,
        created_by: relawanId,
        created_at: now,
        updated_at: now,
      })),
    );
  }

  await knex("field_reports")
    .insert(
      DEMO_REPORTS.map((report) => ({
        ...report,
        user_id: wargaId,
        reported_at: now,
        created_at: now,
        updated_at: now,
      })),
    )
    .onConflict("client_event_id")
    .merge(["type", "description", "location", "lat", "lng", "verified", "updated_at"]);
};
