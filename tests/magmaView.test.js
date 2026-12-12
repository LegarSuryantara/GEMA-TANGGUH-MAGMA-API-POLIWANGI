import test from "node:test";
import assert from "node:assert/strict";
import { buildHazardCardModel, formatIndoDateTime } from "../src/lib/magmaView.js";

const SAMPLE_PAYLOAD = {
  source: "MAGMA Indonesia, PVMBG",
  disclaimer: "Bukan merupakan kanal peringatan resmi PVMBG.",
  categories: [
    {
      id: "gunung",
      fetchedAt: "2026-12-12T10:00:00Z",
      stale: false,
      latestEruption: {
        volcanoCode: "SMR",
        volcanoName: "Semeru",
        occurredAt: "2026-12-12T08:30:00Z",
        levelLabel: "Level III (Siaga)",
      },
      items: [
        {
          code: "RAU",
          name: "Raung",
          level: 2,
          levelLabel: "Level II (Waspada)",
          levelSince: "2026-12-11",
          latitude: -8.125,
          longitude: 114.042,
          elevationM: 3332,
          regency: "Banyuwangi",
          province: "Jawa Timur",
          report: {
            recommendation: "Masyarakat dan wisatawan tidak mendekati kawah puncak radius 3 km.",
          },
        },
        {
          code: "SMR",
          name: "Semeru",
          level: 3,
          levelLabel: "Level III (Siaga)",
          levelSince: "2026-11-15",
          latitude: -8.108,
          longitude: 112.922,
          elevationM: 3676,
          regency: "Lumajang",
          province: "Jawa Timur",
          hasVona: true,
        },
      ],
    },
    {
      id: "gempa",
      fetchedAt: "2026-12-12T10:05:00Z",
      stale: false,
      items: [
        {
          id: "eq-1",
          title: "Gempa M 5.4 Melonguane",
          magnitude: 5.4,
          depthKm: 18,
          intensity: "III MMI",
          location: "98 km BaratDaya Melonguane",
          nearestCity: "Melonguane",
          tsunamiPotential: false,
          occurredAt: "2026-12-12T07:00:00Z",
          latitude: 3.12,
          longitude: 126.45,
        },
      ],
    },
    {
      id: "tsunami",
      fetchedAt: "2026-12-12T10:05:00Z",
      stale: false,
      items: [],
    },
    {
      id: "longsor",
      fetchedAt: "2026-12-12T10:05:00Z",
      stale: false,
      items: [
        {
          id: "gm-1",
          title: "Gerakan Tanah Songgon",
          village: "Sumberarum",
          district: "Songgon",
          regency: "Banyuwangi",
          province: "Jawa Timur",
          occurredAt: "2026-12-12T05:00:00Z",
          latitude: -8.19,
          longitude: 114.12,
        },
      ],
    },
  ],
};

test("buildHazardCardModel returns null when payload or category is missing", () => {
  assert.equal(buildHazardCardModel(null, "gunung"), null);
  assert.equal(buildHazardCardModel(SAMPLE_PAYLOAD, "kategori-asing"), null);
});

test("buildHazardCardModel selects volcano by selectedVolcanoCode and exposes coordinates", () => {
  const model = buildHazardCardModel(SAMPLE_PAYLOAD, "gunung", {
    selectedVolcanoCode: "SMR",
  });
  assert.equal(model.title, "Semeru");
  assert.equal(model.selectedCode, "SMR");
  assert.equal(model.latitude, -8.108);
  assert.equal(model.longitude, 112.922);
  assert.equal(model.badge, "VONA TERSEDIA");
  assert.equal(model.source, "MAGMA Indonesia, PVMBG");
});

test("buildHazardCardModel falls back to Raung and preserves official Level II recommendation", () => {
  const model = buildHazardCardModel(SAMPLE_PAYLOAD, "gunung");
  assert.equal(model.title, "Raung");
  assert.equal(model.selectedCode, "RAU");
  assert.equal(model.level, "Level II (Waspada)");
  assert.match(model.subtitle, /radius 3 km/i);
  assert.equal(model.latitude, -8.125);
  assert.equal(model.longitude, 114.042);
});

test("buildHazardCardModel handles earthquake, empty tsunami, and ground movement coordinates", () => {
  const gempa = buildHazardCardModel(SAMPLE_PAYLOAD, "gempa");
  assert.equal(gempa.level, "M 5.4");
  assert.equal(gempa.latitude, 3.12);
  assert.equal(gempa.longitude, 126.45);
  assert.equal(gempa.m3Val, "Tidak Berpotensi");

  const tsunami = buildHazardCardModel(SAMPLE_PAYLOAD, "tsunami");
  assert.equal(tsunami.level, "0 Kejadian Aktif");
  assert.equal(tsunami.badge, "TIDAK ADA POTENSI");

  const longsor = buildHazardCardModel(SAMPLE_PAYLOAD, "longsor");
  assert.equal(longsor.title, "Gerakan Tanah Songgon");
  assert.equal(longsor.latitude, -8.19);
  assert.equal(longsor.longitude, 114.12);
});

test("buildHazardCardModel handles empty volcano list and forceStale", () => {
  const emptyModel = buildHazardCardModel(
    { categories: [{ id: "gunung", fetchedAt: "2026-12-12T10:00:00Z", stale: false, items: [] }] },
    "gunung",
    { forceStale: true }
  );
  assert.equal(emptyModel.badge, "DATA KOSONG");
  assert.equal(emptyModel.stale, true);
});

test("formatIndoDateTime handles empty and invalid input safely", () => {
  assert.equal(formatIndoDateTime(""), "Belum tercantum");
  assert.equal(formatIndoDateTime("teks-tidak-valid"), "teks-tidak-valid");
  assert.ok(formatIndoDateTime("2026-12-12T10:00:00Z").includes("2026"));
});
