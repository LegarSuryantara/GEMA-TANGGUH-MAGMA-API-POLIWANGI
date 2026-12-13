import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { formatSosPeople, parseSosHeadcount } from "../src/lib/sosUtils.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("SosCard and SosRequestCard do not hardcode dummy resident tags or address", () => {
  const sosCard = fs.readFileSync(path.join(ROOT, "src/components/beranda/SosCard.jsx"), "utf8");
  const sosReqCard = fs.readFileSync(path.join(ROOT, "src/components/dasbor/SosRequestCard.jsx"), "utf8");

  for (const src of [sosCard, sosReqCard]) {
    assert.doesNotMatch(src, /Dusun Krajan RT 02|1 Orang Dewasa, 1 Anak|Armada #2/);
  }
  assert.match(sosCard, /Tanpa wajib isi form/);
  assert.match(sosCard, /handleTogglePostTag/);
  assert.match(sosCard, /Atur Profil Keluarga/);
  assert.match(sosReqCard, /Patokan \/ Lokasi:/);
  assert.match(sosReqCard, /Dikirim cepat 1-klik/);
});

test("parseSosHeadcount and formatSosPeople convert numeric and text inputs into orang counts", () => {
  assert.equal(parseSosHeadcount(""), 1);
  assert.equal(parseSosHeadcount("6"), 6);
  assert.equal(parseSosHeadcount("6 anggota"), 6);
  assert.equal(parseSosHeadcount("2 Dewasa, 1 Anak"), 3);

  assert.equal(formatSosPeople(""), "");
  assert.equal(formatSosPeople("6"), "6 orang");
  assert.equal(formatSosPeople("6 anggota"), "6 orang");
  assert.equal(formatSosPeople("2 Dewasa, 1 Anak"), "3 orang (2 Dewasa, 1 Anak)");
});
