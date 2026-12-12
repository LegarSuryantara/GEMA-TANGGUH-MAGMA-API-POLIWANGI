// Data simulasi awal Destana: posko evakuasi, warga kelompok rentan, dan sampel laporan lapangan.
// Aman dijalankan berulang (idempoten).
require("dotenv").config({ quiet: true });
const { encrypt } = require("../../api/helpers/crypto.helper");

function protectText(plain, dataKey) {
  if (dataKey && /^[0-9a-fA-F]{64}$/.test(dataKey)) {
    return `enc:${encrypt(plain, dataKey)}`;
  }
  return `raw:${Buffer.from(plain, "utf8").toString("base64url")}`;
}

exports.seed = async function seedDestana(knex) {
  const dataKey = process.env.APP_DATA_KEY || "";
  const relawan = await knex("users").where({ email: "relawan@demo.id" }).first();
  const warga = await knex("users").where({ email: "warga@demo.id" }).first();
  const creatorId = relawan?.id ?? null;

  const shelters = [
    {
      code: "balai",
      name: "Balai Desa",
      occupied: 42,
      capacity: 150,
      status: "Aktif",
      icon: "tent",
      lat: -8.158,
      lng: 114.021,
      created_by: creatorId,
    },
    {
      code: "sdn2",
      name: "SDN 2",
      occupied: 18,
      capacity: 100,
      status: "Siaga",
      icon: "school",
      lat: -8.164,
      lng: 114.024,
      created_by: creatorId,
    },
  ];

  for (const s of shelters) {
    const existing = await knex("shelters").where({ code: s.code }).first();
    if (!existing) {
      await knex("shelters").insert(s);
    }
  }

  const balai = await knex("shelters").where({ code: "balai" }).first();

  const existingResidents = await knex("vulnerable_residents").count({ cnt: "*" }).first();
  if (Number(existingResidents?.cnt || 0) === 0) {
    await knex("vulnerable_residents").insert([
      {
        name_enc: protectText("Mbah Suyati", dataKey),
        address_enc: protectText("Dusun Krajan RT 01/02", dataKey),
        lat: -8.1545,
        lng: 114.0225,
        krb_zone: "Zona KRB III (PVMBG)",
        tags: JSON.stringify(["Lansia", "Kursi Roda"]),
        status: "pending",
        shelter_id: balai?.id ?? null,
        created_by: creatorId,
      },
      {
        name_enc: protectText("Ibu Rina", dataKey),
        address_enc: protectText("Dusun Sumberarum RT 03/01", dataKey),
        lat: -8.1585,
        lng: 114.0205,
        krb_zone: "Zona KRB II (PVMBG)",
        tags: JSON.stringify(["Ibu Hamil"]),
        status: "in_progress",
        shelter_id: balai?.id ?? null,
        created_by: creatorId,
      },
      {
        name_enc: protectText("Pak Karno", dataKey),
        address_enc: protectText("Dusun Krajan RT 04/02", dataKey),
        lat: -8.1645,
        lng: 114.0175,
        krb_zone: "Zona KRB II (PVMBG)",
        tags: JSON.stringify(["Disabilitas"]),
        status: "pending",
        shelter_id: balai?.id ?? null,
        created_by: creatorId,
      },
    ]);
  }

  if (warga) {
    const existingReport = await knex("field_reports")
      .where({ client_event_id: "seed-report-101" })
      .first();
    if (!existingReport) {
      await knex("field_reports").insert({
        client_event_id: "seed-report-101",
        user_id: warga.id,
        type: "Retakan Tanah",
        location: "RT 03 / RW 01",
        description: "Retakan melintang di bahu jalan penghubung dusun.",
        lat: -8.164,
        lng: 114.0155,
        photo_file: null,
        verified: false,
        reported_at: new Date(),
      });
    }
  }

  const existingLogistics = await knex("logistics").count({ cnt: "*" }).first();
  if (Number(existingLogistics?.cnt || 0) === 0) {
    await knex("logistics").insert([
      {
        name: "Masker Debu & N95",
        available: 1200,
        target: 2000,
        unit: "pcs",
        tone: "amber",
        is_fleet: false,
        updated_by: creatorId,
      },
      {
        name: "Air Bersih & Tangki Posko",
        available: 8500,
        target: 10000,
        unit: "L",
        tone: "sky",
        is_fleet: false,
        updated_by: creatorId,
      },
      {
        name: "Selimut & Kasur Lansia",
        available: 240,
        target: 300,
        unit: "unit",
        tone: "green",
        is_fleet: false,
        updated_by: creatorId,
      },
      {
        name: "Tabung Oksigen Darurat",
        available: 12,
        target: 15,
        unit: "unit",
        tone: "green",
        is_fleet: false,
        updated_by: creatorId,
      },
      {
        name: "Armada Siaga Desa",
        available: 6,
        target: 8,
        unit: "unit",
        tone: "sky",
        is_fleet: true,
        updated_by: creatorId,
      },
    ]);
  }
};
