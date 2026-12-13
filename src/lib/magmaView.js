// Pemetaan respons resmi GET /api/magma/hazards ke kartu tampilan warga.
// Patuh Ketentuan Teknis Bab 8:
// - Status & tingkat aktivitas ditampilkan APA ADANYA dari MAGMA (tanpa tafsir/prakiraan ulang).
// - Selalu menyertakan sumber "MAGMA Indonesia, PVMBG", waktu rilis resmi, waktu pembaruan cache,
//   indikator kedaluwarsa (stale), serta disclaimer bukan kanal peringatan resmi PVMBG.

const LEVEL_STYLES = {
  1: "bg-[#e0f2fe] border border-[#bae6fd] text-[#0369a1]",
  2: "bg-[#fef3c7] border border-[#f4df9b] text-[#92400e]",
  3: "bg-[#fdecd4] border border-[#f5cfa0] text-[#b45309]",
  4: "bg-[#fee2e2] border border-[#fecaca] text-[#b91c1c]",
};

export function formatIndoDateTime(isoOrText) {
  if (!isoOrText) return "Belum tercantum";
  const d = new Date(isoOrText);
  if (Number.isNaN(d.getTime())) return String(isoOrText);
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export function buildHazardCardModel(
  hazardsPayload,
  categoryId,
  { selectedVolcanoCode, selectedEventId = null, forceStale = false } = {}
) {
  if (!hazardsPayload?.categories) return null;
  const source = hazardsPayload.source || "MAGMA Indonesia, PVMBG";
  const disclaimer = hazardsPayload.disclaimer || "Bukan merupakan kanal peringatan resmi PVMBG.";
  const cat = hazardsPayload.categories.find((c) => c.id === categoryId);
  if (!cat) return null;

  const stale = Boolean(cat.stale || forceStale);
  const fetchedAtLabel = formatIndoDateTime(cat.fetchedAt);

  if (categoryId === "gunung") {
    const items = Array.isArray(cat.items) ? cat.items : [];
    const chosen =
      items.find((v) => v.code === selectedVolcanoCode) ||
      items.find((v) => /raung/i.test(v.name)) ||
      items[0];

    if (!chosen) {
      return {
        id: "gunung",
        title: "Data Gunung Api",
        level: "Belum Tersedia",
        levelClass: LEVEL_STYLES[1],
        subtitle: "Belum ada item gunung api pada cache MAGMA.",
        boxTitle: "Laporan Letusan Terakhir (VEN)",
        badge: "DATA KOSONG",
        badgeClass: "bg-slate-600 text-white",
        m2Label: "Lokasi",
        m2Val: "-",
        m3Label: "Ketinggian",
        m3Val: "-",
        note: "Tunggu pembaruan pemantau latar belakang.",
        publishedAtLabel: "-",
        fetchedAtLabel,
        stale,
        source,
        disclaimer,
        tech: { koordinat: "-", puncak: "-", notice: "-" },
        volcanoOptions: [],
        selectedCode: null,
      };
    }

    const ven = cat.latestEruption;
    const isThisVolcanoErupting = ven && (ven.volcanoCode === chosen.code || ven.volcanoName === chosen.name);
    const publishedRaw = chosen.report?.date || chosen.levelSince || ven?.occurredAt || null;

    return {
      id: "gunung",
      title: chosen.name,
      level: chosen.levelLabel || (chosen.level ? `Level ${chosen.level}` : "Status Resmi MAGMA"),
      levelNum: Number.isInteger(Number(chosen.level)) ? Number(chosen.level) : null,
      levelClass: LEVEL_STYLES[chosen.level] || LEVEL_STYLES[2],
      recommendation: chosen.report?.recommendation || null,
      subtitle:
        chosen.report?.recommendation ||
        `Status resmi ${chosen.levelLabel || "-"} tercatat sejak ${chosen.levelSince || "-"}. Ikuti arahan resmi PVMBG dan BPBD setempat.`,
      boxTitle: isThisVolcanoErupting
        ? `Informasi Letusan Terakhir (VEN — ${ven.volcanoName})`
        : ven
          ? `VEN Terbaru Nasional: ${ven.volcanoName}`
          : "Informasi Laporan Gunung Api (VAR)",
      badge: chosen.hasVona ? "VONA TERSEDIA" : (chosen.levelLabel || "STATUS RESMI"),
      badgeClass: chosen.level >= 3 ? "bg-[#ea7915] text-white" : "bg-[#0284c7] text-white",
      m2Label: "Wilayah",
      m2Val: [chosen.regency, chosen.province].filter(Boolean).join(", ") || "-",
      m3Label: "Elevasi Puncak",
      m3Val: chosen.elevationM ? `${chosen.elevationM} mdpl` : "-",
      note: ven
        ? `VEN terakhir tercatat pada ${formatIndoDateTime(ven.occurredAt)} (${ven.levelLabel || "MAGMA"}).`
        : "Data disalin utuh tanpa mengubah status resmi MAGMA Indonesia.",
      publishedAtLabel: formatIndoDateTime(publishedRaw),
      fetchedAtLabel,
      stale,
      source,
      disclaimer,
      tech: {
        koordinat:
          chosen.latitude !== null && chosen.longitude !== null
            ? `${chosen.latitude}, ${chosen.longitude}`
            : "-",
        puncak: chosen.elevationM ? `${chosen.elevationM} mdpl` : "-",
        notice: chosen.report?.noticeNumber || chosen.code || "-",
      },
      volcanoOptions: items.map((v) => ({
        code: v.code,
        label: `${v.name} — ${v.levelLabel || "MAGMA"}`,
      })),
      selectedCode: chosen.code,
      latitude: Number.isFinite(Number(chosen.latitude)) ? Number(chosen.latitude) : null,
      longitude: Number.isFinite(Number(chosen.longitude)) ? Number(chosen.longitude) : null,
    };
  }

  if (categoryId === "gempa") {
    const items = Array.isArray(cat.items) ? cat.items : [];
    const latest = items.find((item) => item.id === selectedEventId) || items[0];
    if (!latest) {
      return {
        id: "gempa",
        title: "Gempa Bumi Terkini",
        level: "Tidak Ada Data",
        levelClass: LEVEL_STYLES[1],
        subtitle: "Belum terdapat laporan gempa bumi pada cache terakhir MAGMA.",
        boxTitle: "Kajian Gempa Bumi PVMBG",
        badge: "TERPANTAU",
        badgeClass: "bg-[#0284c7] text-white",
        m2Label: "Kedalaman",
        m2Val: "-",
        m3Label: "Potensi Tsunami",
        m3Val: "-",
        note: "Sumber resmi: MAGMA Indonesia, PVMBG.",
        publishedAtLabel: "-",
        fetchedAtLabel,
        stale,
        source,
        disclaimer,
        tech: { koordinat: "-", puncak: "-", notice: "-" },
      };
    }

    return {
      id: "gempa",
      title: latest.title || latest.location || "Kejadian Gempa Bumi",
      level: latest.magnitude ? `M ${latest.magnitude}` : "Laporan Gempa",
      levelClass: latest.tsunamiPotential ? LEVEL_STYLES[4] : LEVEL_STYLES[2],
      subtitle: [latest.location, latest.nearestCity].filter(Boolean).join(" • ") || "Laporan resmi gempa bumi MAGMA Indonesia.",
      boxTitle: "Detail Kajian Gempa Bumi MAGMA",
      badge: latest.intensity || (latest.magnitude ? `M ${latest.magnitude}` : "MAGMA"),
      badgeClass: latest.tsunamiPotential ? "bg-[#dc2626] text-white" : "bg-[#d97706] text-white",
      m2Label: "Kedalaman",
      m2Val: latest.depthKm !== null && latest.depthKm !== undefined ? `${latest.depthKm} km` : "-",
      m3Label: "Potensi Tsunami",
      m3Val: latest.tsunamiPotential ? "Berpotensi Tsunami" : "Tidak Berpotensi",
      note: `Total ${cat.items.length} kejadian gempa tersimpan di cache resmi MAGMA.`,
      publishedAtLabel: formatIndoDateTime(latest.occurredAt),
      fetchedAtLabel,
      stale,
      source,
      disclaimer,
      officialUrl: latest.url || null,
      tech: {
        koordinat:
          latest.latitude !== null && latest.longitude !== null
            ? `${latest.latitude}, ${latest.longitude}`
            : "-",
        puncak: latest.depthKm ? `Kedalaman ${latest.depthKm} km` : "-",
        notice: latest.id || "-",
      },
      latitude: Number.isFinite(Number(latest.latitude)) ? Number(latest.latitude) : null,
      longitude: Number.isFinite(Number(latest.longitude)) ? Number(latest.longitude) : null,
    };
  }

  if (categoryId === "tsunami") {
    const items = Array.isArray(cat.items) ? cat.items : [];
    const latest = items.find((item) => item.id === selectedEventId) || items[0];
    if (!latest) {
      return {
        id: "tsunami",
        title: "Kajian Gempa Berpotensi Tsunami",
        level: "0 Kejadian Aktif",
        levelClass: LEVEL_STYLES[1],
        subtitle:
          "Tidak terdapat laporan gempa bumi berpotensi tsunami pada data kajian MAGMA terakhir.",
        boxTitle: "Status Kajian Tsunami MAGMA",
        badge: "TIDAK ADA POTENSI",
        badgeClass: "bg-[#0284c7] text-white",
        m2Label: "Kejadian Tercatat",
        m2Val: "0 Laporan",
        m3Label: "Sumber Kajian",
        m3Val: "PVMBG",
        note: "Tetap pantau informasi peringatan dini resmi dari PVMBG, BMKG, dan BPBD setempat.",
        publishedAtLabel: fetchedAtLabel,
        fetchedAtLabel,
        stale,
        source,
        disclaimer,
        tech: { koordinat: "-", puncak: "-", notice: "-" },
      };
    }

    return {
      id: "tsunami",
      title: latest.title || latest.location || "Gempa Berpotensi Tsunami",
      level: latest.magnitude ? `M ${latest.magnitude} (Potensi Tsunami)` : "Berpotensi Tsunami",
      levelClass: LEVEL_STYLES[4],
      subtitle: [latest.location, latest.nearestCity].filter(Boolean).join(" • "),
      boxTitle: "Kajian Gempa Berpotensi Tsunami PVMBG",
      badge: "BERPOTENSI TSUNAMI",
      badgeClass: "bg-[#dc2626] text-white",
      m2Label: "Kedalaman",
      m2Val: latest.depthKm ? `${latest.depthKm} km` : "-",
      m3Label: "Intensitas",
      m3Val: latest.intensity || "-",
      note: "Segera ikuti instruksi evakuasi resmi dari BMKG, PVMBG, dan BPBD setempat.",
      publishedAtLabel: formatIndoDateTime(latest.occurredAt),
      fetchedAtLabel,
      stale,
      source,
      disclaimer,
      officialUrl: latest.url || null,
      tech: {
        koordinat: `${latest.latitude ?? "-"}, ${latest.longitude ?? "-"}`,
        puncak: latest.depthKm ? `Kedalaman ${latest.depthKm} km` : "-",
        notice: latest.id || "-",
      },
      latitude: Number.isFinite(Number(latest.latitude)) ? Number(latest.latitude) : null,
      longitude: Number.isFinite(Number(latest.longitude)) ? Number(latest.longitude) : null,
    };
  }

  // longsor (Gerakan Tanah)
  const items = Array.isArray(cat.items) ? cat.items : [];
  const latest = items.find((item) => item.id === selectedEventId) || items[0];
  if (!latest) {
    return {
      id: "longsor",
      title: "Tanggapan Gerakan Tanah",
      level: "Tidak Ada Laporan",
      levelClass: LEVEL_STYLES[1],
      subtitle: "Belum terdapat laporan tanggapan gerakan tanah pada cache terakhir MAGMA.",
      boxTitle: "Informasi Gerakan Tanah PVMBG",
      badge: "TERPANTAU",
      badgeClass: "bg-[#0284c7] text-white",
      m2Label: "Wilayah",
      m2Val: "-",
      m3Label: "Jumlah Laporan",
      m3Val: "0",
      note: "Sumber resmi: MAGMA Indonesia, PVMBG.",
      publishedAtLabel: "-",
      fetchedAtLabel,
      stale,
      source,
      disclaimer,
      tech: { koordinat: "-", puncak: "-", notice: "-" },
    };
  }

  return {
    id: "longsor",
    title: latest.title || "Kejadian Gerakan Tanah",
    level: "Laporan Resmi PVMBG",
    levelClass: LEVEL_STYLES[3],
    subtitle: [latest.village, latest.district, latest.regency, latest.province].filter(Boolean).join(", ") || "Laporan tanggapan gerakan tanah MAGMA Indonesia.",
    boxTitle: "Kajian Gerakan Tanah PVMBG",
    badge: latest.regency || latest.province || "GERAKAN TANAH",
    badgeClass: "bg-[#d97706] text-white",
    m2Label: "Kecamatan",
    m2Val: latest.district || "-",
    m3Label: "Total Laporan",
    m3Val: `${cat.items.length} Kejadian`,
    note: "Data laporan gerakan tanah ditampilkan sesuai publikasi resmi MAGMA Indonesia.",
    publishedAtLabel: formatIndoDateTime(latest.occurredAt),
    fetchedAtLabel,
    stale,
    source,
    disclaimer,
    officialUrl: latest.url || null,
    tech: {
      koordinat:
        latest.latitude !== null && latest.longitude !== null
          ? `${latest.latitude}, ${latest.longitude}`
          : "-",
      puncak: latest.province || "-",
      notice: latest.id || "-",
    },
    latitude: Number.isFinite(Number(latest.latitude)) ? Number(latest.latitude) : null,
    longitude: Number.isFinite(Number(latest.longitude)) ? Number(latest.longitude) : null,
  };
}
