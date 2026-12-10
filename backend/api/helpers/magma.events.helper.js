// Membandingkan data MAGMA terbaru dengan pembanding sebelumnya → kejadian untuk magma_events.
// Tanpa pembanding (pertama kali jalan) tidak ada kejadian: data pertama hanya pembanding.
//
// Level gunung dibandingkan dengan LEVEL TERAKHIR YANG DIKETAHUI per gunung (bukan snapshot
// mentah), supaya satu polling rusak (level null / gunung hilang) tidak menyembunyikan kenaikan
// level berikutnya.
const { levelLabel } = require("./magma.mapper.helper");

const toDate = (iso) => {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
};

// Label untuk judul kejadian (teks internal, bukan status resmi): di luar 1–4 → "Level <angka>".
const titleLevel = (level) => levelLabel(level) ?? `Level ${level}`;

const event = (fields, detectedAt) => ({
  volcanoCode: null,
  levelFrom: null,
  levelTo: null,
  tsunamiPotential: false,
  occurredAt: null,
  ...fields,
  detectedAt,
});

// { kode: level } terakhir yang diketahui; level non-integer dan gunung yang hilang tidak menghapus.
function nextLevelState(previousLevels, volcanoes) {
  const levels = { ...(previousLevels ?? {}) };
  for (const v of volcanoes) {
    if (Number.isInteger(v.level)) levels[v.code] = v.level;
  }
  return levels;
}

// previous = { levels: { kode: level }, updatedAt: ISO }. updatedAt (waktu pembanding disimpan)
// ada di ref: transisi yang sama di waktu lain tetap tercatat, ulangan run yang sama tidak.
function levelChanges(previous, current, detectedAt) {
  const { levels, updatedAt } = previous;
  return current
    .filter((v) => Number.isInteger(v.level) && Number.isInteger(levels[v.code]) && v.level !== levels[v.code])
    .map((v) => {
      const from = levels[v.code];
      return event(
        {
          type: "LEVEL_CHANGED",
          ref: `${v.code}:${from}->${v.level}:${updatedAt}`,
          volcanoCode: v.code,
          levelFrom: from,
          levelTo: v.level,
          title: `${v.name}: ${titleLevel(from)} → ${titleLevel(v.level)}`,
          payload: v,
        },
        detectedAt,
      );
    });
}

// Item "baru" = id belum pernah ada DAN tidak lebih tua dari item tertua di pembanding.
// Item lama yang tergeser kembali ke halaman 1 (mis. laporan terbaru ditarik MAGMA) bukan kejadian.
// Waktu tidak diketahui → anggap baru (lebih baik alarm daripada terlewat).
// Kajian gempa yang sudah ada lalu diubah MAGMA menjadi berpotensi tsunami → kejadian tersendiri.
function tsunamiFlagged(previous, current, detectedAt) {
  const before = new Map(previous.map((item) => [item.id, item.tsunamiPotential === true]));
  return current
    .filter((item) => item.tsunamiPotential === true && before.get(item.id) === false)
    .map((item) =>
      event(
        {
          type: "NEW_EARTHQUAKE",
          ref: `${item.id}:tsunami`,
          tsunamiPotential: true,
          title: item.title,
          occurredAt: toDate(item.occurredAt),
          payload: item,
        },
        detectedAt,
      ),
    );
}

function newItems(type, previous, current, detectedAt) {
  const seen = new Set(previous.map((item) => item.id));
  const times = previous.map((item) => toDate(item.occurredAt)?.getTime()).filter(Number.isFinite);
  const oldest = times.length > 0 ? Math.min(...times) : null;
  return current
    .filter((item) => !seen.has(item.id))
    .filter((item) => {
      const at = toDate(item.occurredAt)?.getTime();
      return oldest === null || !Number.isFinite(at) || at >= oldest;
    })
    .map((item) =>
      event(
        {
          type,
          ref: item.id,
          tsunamiPotential: item.tsunamiPotential === true,
          title: item.title,
          occurredAt: toDate(item.occurredAt),
          payload: item,
        },
        detectedAt,
      ),
    );
}

function newEruption(previous, current, detectedAt) {
  if (!current || !previous || current.id === previous.id) return [];
  const at = toDate(current.occurredAt)?.getTime();
  const before = toDate(previous.occurredAt)?.getTime();
  // VEN lama yang kembali jadi "terbaru" (VEN terbaru ditarik) bukan letusan baru.
  if (Number.isFinite(at) && Number.isFinite(before) && at < before) return [];
  return [
    event(
      {
        type: "NEW_ERUPTION",
        ref: current.id,
        volcanoCode: current.volcanoCode,
        title: `Erupsi ${current.volcanoName}`,
        occurredAt: toDate(current.occurredAt),
        payload: current,
      },
      detectedAt,
    ),
  ];
}

// previous: pembanding sumber itu (undefined = belum ada). Untuk volcano-list berbentuk
// { levels, updatedAt }; sumber lain berupa snapshot ringkas sebelumnya.
function detectEvents(source, previous, current, detectedAt) {
  if (previous === undefined) return [];
  switch (source) {
    case "volcano-list":
      return levelChanges(previous, current, detectedAt);
    case "eruption":
      return newEruption(previous, current, detectedAt);
    case "earthquake":
      return [
        ...newItems("NEW_EARTHQUAKE", previous, current, detectedAt),
        ...tsunamiFlagged(previous, current, detectedAt),
      ];
    case "ground-movement":
      return newItems("NEW_GROUND_MOVEMENT", previous, current, detectedAt);
    default:
      return [];
  }
}

module.exports = { detectEvents, nextLevelState };
