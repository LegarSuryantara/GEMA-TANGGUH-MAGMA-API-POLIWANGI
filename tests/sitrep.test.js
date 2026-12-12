import test from "node:test";
import assert from "node:assert/strict";
import { buildSitrep } from "../src/lib/sitrep.js";

test("buildSitrep uses official MAGMA raungStatus instead of hardcoded Level III", () => {
  const result = buildSitrep({
    kpi: { rentan: 12, merah: 3, posko: 45 },
    shelters: [
      { id: "s1", name: "Balai Desa Sumberarum", occupied: 45, capacity: 150 },
      { id: "s2", name: "SDN 2", occupied: 0, capacity: 80 },
    ],
    timeline: [{ time: "19:00 WIB", text: "Laporan jalan diverifikasi", tone: "green" }],
    reports: [
      { id: 1, verified: true },
      { id: 2, verified: false },
    ],
    raungStatus: {
      name: "Raung",
      levelLabel: "Level II (Waspada)",
      hasVona: false,
    },
    latestEruption: {
      volcanoName: "Semeru",
      levelLabel: "Level III (Siaga)",
    },
  });

  assert.match(result.text, /Status: Raung Level II \(Waspada\) \(MAGMA PVMBG\)/);
  assert.doesNotMatch(result.text, /Gunung Raung Level III/);
  assert.match(result.text, /VEN Terakhir: Semeru/);
  assert.match(result.text, /Hunian Posko Utama: 45\/150/);
  assert.match(result.text, /Laporan lapangan belum terverifikasi: 1/);
  assert.match(result.text, /MAGMA Indonesia, PVMBG\. Bukan merupakan kanal peringatan resmi PVMBG\./);
  assert.deepEqual(result.posko, { jumlah: 2, terisi: 45, kapasitas: 230 });
  assert.deepEqual(result.laporan, { total: 2, menunggu: 1 });
});

test("buildSitrep handles missing MAGMA payload and empty arrays safely", () => {
  const result = buildSitrep({ kpi: { rentan: 0, merah: 0, posko: 0 } });
  assert.match(result.text, /Menunggu sinkronisasi resmi MAGMA Indonesia, PVMBG/);
  assert.equal(result.terakhir, "-");
  assert.deepEqual(result.posko, { jumlah: 0, terisi: 0, kapasitas: 0 });
});
