import test from "node:test";
import assert from "node:assert/strict";
import { buildLocationCardModel } from "../src/lib/locationView.js";

test("buildLocationCardModel adapts distance, status, region, and recommendation to clicked volcano", () => {
  const raung = {
    code: "RAU",
    name: "Raung",
    level: 2,
    levelLabel: "Level II (Waspada)",
    levelSince: "2026-12-10",
    latitude: -8.125,
    longitude: 114.042,
    regency: "Banyuwangi",
    province: "Jawa Timur",
    report: { recommendation: "Jauhi kawah radius 3 km." },
  };
  const semeru = {
    code: "SMR",
    name: "Semeru",
    level: 3,
    levelLabel: "Level III (Siaga)",
    levelSince: "2026-12-01",
    latitude: -8.108,
    longitude: 112.922,
    regency: "Lumajang",
    province: "Jawa Timur",
    report: { recommendation: "Jangan beraktivitas di sektor tenggara Besuk Kobokan 13 km." },
  };
  const bromo = {
    code: "BRO",
    name: "Bromo",
    level: 1,
    levelLabel: "Level I (Normal)",
    levelSince: "2026-11-20",
    latitude: -7.942,
    longitude: 112.95,
    regency: "Probolinggo",
    province: "Jawa Timur",
  };

  const raungModel = buildLocationCardModel({
    activeVolcano: raung,
    raungStatus: raung,
    notifZoneLabel: "Zona KRB Raung",
  });
  assert.match(raungModel.distanceLabel, /km dari Kawah Raung/);
  assert.match(raungModel.statusText, /Level II \(Waspada\) • Zona KRB Raung/);
  assert.equal(raungModel.recommendationText, "Jauhi kawah radius 3 km.");

  const semeruModel = buildLocationCardModel({
    activeVolcano: semeru,
    raungStatus: raung,
    notifZoneLabel: "Zona KRB Raung",
  });
  assert.match(semeruModel.distanceLabel, /km dari Kawah Semeru/);
  assert.doesNotMatch(semeruModel.distanceLabel, /Kawah Raung/);
  assert.match(semeruModel.statusText, /Level III \(Siaga\) • Lumajang, Jawa Timur/);
  assert.match(semeruModel.recommendationText, /Besuk Kobokan 13 km/);

  const bromoModel = buildLocationCardModel({
    activeVolcano: bromo,
    raungStatus: raung,
    shelters: [{ name: "Balai Desa" }],
  });
  assert.match(bromoModel.distanceLabel, /km dari Kawah Bromo/);
  assert.match(bromoModel.statusText, /Level I \(Normal\) • Probolinggo, Jawa Timur/);
  assert.match(bromoModel.recommendationText, /Status resmi G\. Bromo tercatat sejak 2026-11-20/);
});
