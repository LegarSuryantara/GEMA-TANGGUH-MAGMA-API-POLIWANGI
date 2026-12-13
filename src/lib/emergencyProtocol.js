// Pembuat panduan Protokol Tindakan Darurat yang menyesuaikan level gunung aktif
// (hasil klik peta / dropdown) maupun keempat kategori bencana alam di Beranda Warga.

const VOLCANO_LEVEL_PROTOCOLS = Object.freeze({
  1: {
    levelLabel: "Level I (Normal)",
    badgeClass: "bg-[#e8f8ef] border border-[#9ce2be] text-[#0f7d52]",
    steps: [
      "Aktivitas berada pada batas dasar (normal); masyarakat tetap dapat beraktivitas sehari-hari secara normal.",
      "Dilarang mendekati atau memasuki lubang kawah aktif maupun area berpotensi gas beracun di sekitar puncak.",
      "Pantau terus perkembangan status resmi gunung api melalui kanal MAGMA Indonesia, PVMBG.",
      "Kenali lokasi titik kumpul aman desa serta simpan nomor kontak darurat setempat.",
    ],
  },
  2: {
    levelLabel: "Level II (Waspada)",
    badgeClass: "bg-[#fef3c7] border border-[#f4df9b] text-[#92400e]",
    steps: [
      "Terjadi peningkatan kegempaan vulkanik di atas batas normal; patuhi pembatasan radius wisata dan pendakian dari PVMBG.",
      "Siapkan masker basah atau N95 sebagai antisipasi potensi hujan abu vulkanik tipis di sekitar lereng.",
      "Amankan dokumen penting, obat-obatan pribadi, serta hewan ternak pada tempat yang mudah dievakuasi.",
      "Tingkatkan kewaspadaan dan ikuti penyuluhan serta arahan resmi Pos Pengamatan Gunung Api dan BPBD.",
    ],
  },
  3: {
    levelLabel: "Level III (Siaga)",
    badgeClass: "bg-[#fdecd4] border border-[#f5cfa0] text-[#b45309]",
    steps: [
      "Sterilkan dan hentikan seluruh aktivitas masyarakat di dalam zona bahaya sesuai rekomendasi resmi PVMBG.",
      "Siapkan sarana darurat, tas siaga bencana, masker N95, air bersih, serta pastikan listrik dan gas aman sebelum mengungsi.",
      "Lakukan kesiapsiagaan penuh evakuasi dan koordinasikan penjemputan warga rentan (lansia, disabilitas, ibu hamil) dengan Relawan Desa.",
      "Waspadai ancaman awan panas, lontaran material pijar, hujan abu lebat, serta lahar hujan di alur sungai berhulu puncak.",
    ],
  },
  4: {
    levelLabel: "Level IV (Awas)",
    badgeClass: "bg-[#fee2e2] border border-[#fecaca] text-[#b91c1c]",
    steps: [
      "Evakuasi WAJIB dan segera keluar dari seluruh zona bahaya sesuai Peta Kawasan Rawan Bencana (KRB) menuju posko aman.",
      "Jauhi lembah dan alur sungai yang berhulu di puncak gunung untuk menghindari awan panas, aliran lava, dan lahar.",
      "Gunakan masker N95 dan pelindung mata selama hujan abu serta ikuti jalur evakuasi aman yang diarahkan petugas BPBD.",
      "Dilarang kembali ke rumah atau zona terlarang sebelum ada pencabutan status darurat resmi dari PVMBG dan pemerintah daerah.",
    ],
  },
});

function parseVolcanoLevel(volcano, hazardModel) {
  const numeric = Number(volcano?.level ?? hazardModel?.levelNum);
  if (Number.isInteger(numeric) && numeric >= 1 && numeric <= 4) return numeric;

  const text = String(volcano?.levelLabel || hazardModel?.level || "");
  if (/\bLevel\s*IV\b|Awas/i.test(text)) return 4;
  if (/\bLevel\s*III\b|Siaga/i.test(text)) return 3;
  if (/\bLevel\s*II\b|Waspada/i.test(text)) return 2;
  if (/\bLevel\s*I\b|Normal/i.test(text)) return 1;
  return 2;
}

function formatVolcanoName(rawName) {
  const name = String(rawName || "Gunung Raung").trim();
  return /^gunung\b/i.test(name) ? name : `Gunung ${name}`;
}

function buildVolcanoProtocol({ volcano, hazardModel, loading }) {
  if (loading && !volcano && !hazardModel) {
    return {
      title: "Protokol Tindakan Darurat",
      subtitle: "Panduan tindakan (memuat status resmi MAGMA PVMBG...)",
      badgeLabel: "Memuat",
      badgeClass: "bg-slate-100 border border-slate-200 text-slate-600",
      officialNote: "",
      steps: VOLCANO_LEVEL_PROTOCOLS[2].steps,
    };
  }

  const level = parseVolcanoLevel(volcano, hazardModel);
  const spec = VOLCANO_LEVEL_PROTOCOLS[level] || VOLCANO_LEVEL_PROTOCOLS[2];
  const volcanoName = formatVolcanoName(volcano?.name || hazardModel?.title);
  const statusLabel = volcano?.levelLabel || hazardModel?.level || spec.levelLabel;
  const officialNote = String(
    volcano?.report?.recommendation || hazardModel?.recommendation || ""
  ).trim();

  return {
    title: "Protokol Tindakan Darurat",
    subtitle: `Panduan tindakan sesuai status ${volcanoName}: ${statusLabel} (MAGMA PVMBG)`,
    badgeLabel: statusLabel,
    badgeClass: spec.badgeClass,
    officialNote,
    steps: spec.steps,
  };
}

function buildEarthquakeProtocol({ hazardModel, selectedEvent }) {
  const sourceEvent = selectedEvent || hazardModel;
  const rawMag = Number(
    selectedEvent?.magnitude ??
      /M\s*([0-9]+(?:[.,][0-9]+)?)/i.exec(String(hazardModel?.level || ""))?.[1]?.replace(",", ".")
  );
  const tsunamiRisk = Boolean(
    selectedEvent?.tsunamiPotential || /Berpotensi Tsunami/i.test(String(hazardModel?.m3Val || ""))
  );
  const strongQuake = tsunamiRisk || (Number.isFinite(rawMag) && rawMag >= 5.0);
  const eventTitle = selectedEvent?.title || selectedEvent?.location || hazardModel?.title || "Gempa Bumi Terkini";
  const badgeLabel = Number.isFinite(rawMag)
    ? `M ${String(rawMag).replace(".", ",")}${tsunamiRisk ? " • Potensi Tsunami" : strongQuake ? " • Waspada" : ""}`
    : hazardModel?.level || "Pemantauan Gempa";

  const badgeClass = tsunamiRisk
    ? "bg-[#fee2e2] border border-[#fecaca] text-[#b91c1c]"
    : strongQuake
      ? "bg-[#fdecd4] border border-[#f5cfa0] text-[#b45309]"
      : "bg-[#fef3c7] border border-[#f4df9b] text-[#92400e]";

  const steps = strongQuake
    ? [
        "Saat guncangan terasa kuat, merunduk, berlindung di bawah meja kokoh, dan lindungi kepala serta leher dari kaca atau benda jatuh.",
        "Setelah guncangan mereda, segera keluar menuju lapangan terbuka melalui tangga darurat (jangan gunakan lift).",
        "Matikan aliran listrik dan gas bila melihat retakan struktur bangunan serta waspadai potensi gempa susulan.",
        tsunamiRisk
          ? "Gempa terdeteksi berpotensi tsunami: warga wilayah pesisir wajib segera menjauh dari pantai menuju dataran tinggi."
          : "Pantau kajian lanjutan gempa bumi dan potensi tsunami melalui informasi resmi MAGMA Indonesia (PVMBG) dan BMKG.",
      ]
    : [
        "Tetap tenang saat getaran ringan dirasakan; jauhi kaca jendela, rak tinggi, atau benda gantung yang berisiko jatuh.",
        "Pastikan jalur evakuasi rumah tidak terhalang barang serta simpan senter, kotak P3K, dan tas siaga di tempat mudah dijangkau.",
        "Periksa kondisi sambungan listrik, selang gas, dan struktur dinding rumah setelah getaran berakhir.",
        "Ikuti pembaruan parameter gempa bumi hanya dari kanal resmi MAGMA Indonesia (PVMBG) dan BMKG.",
      ];

  return {
    title: "Protokol Tindakan Darurat",
    subtitle: `Panduan tindakan Gempa Bumi sesuai data terbaru: ${eventTitle} (MAGMA PVMBG)`,
    badgeLabel,
    badgeClass,
    officialNote: "",
    steps,
  };
}

function buildTsunamiProtocol({ hazardModel, selectedEvent }) {
  const active = Boolean(
    selectedEvent?.tsunamiPotential ||
      /Berpotensi Tsunami/i.test(String(hazardModel?.badge || hazardModel?.level || ""))
  );
  const eventTitle =
    selectedEvent?.title ||
    selectedEvent?.location ||
    hazardModel?.title ||
    "Kajian Gempa Berpotensi Tsunami";

  if (active) {
    return {
      title: "Protokol Tindakan Darurat",
      subtitle: `Panduan siaga Tsunami aktif: ${eventTitle} (MAGMA PVMBG)`,
      badgeLabel: "Berpotensi Tsunami",
      badgeClass: "bg-[#fee2e2] border border-[#fecaca] text-[#b91c1c]",
      officialNote: "",
      steps: [
        "Evakuasi SEGERA menjauhi garis pantai dan muara sungai menuju dataran tinggi (minimal 20–30 mdpl) atau bangunan evakuasi vertikal.",
        "Jangan menunggu gelombang pertama terlihat; segera menjauh bila air laut surut tiba-tiba atau terdengar gemuruh dari arah laut.",
        "Prioritaskan keselamatan jiwa tanpa membawa barang berlebih dan bantu evakuasi anak-anak, lansia, serta penyandang disabilitas.",
        "Dilarang kembali ke kawasan pesisir sebelum ada pernyataan resmi pencabutan peringatan tsunami dari BMKG, PVMBG, dan BPBD.",
      ],
    };
  }

  return {
    title: "Protokol Tindakan Darurat",
    subtitle: "Panduan kesiapsiagaan Tsunami wilayah pesisir berdasarkan pantauan MAGMA PVMBG",
    badgeLabel: hazardModel?.level || "Tidak Ada Potensi Aktif",
    badgeClass: "bg-[#e0f2fe] border border-[#bae6fd] text-[#0369a1]",
    officialNote: "",
    steps: [
      "Kenali peta jalur evakuasi tsunami dan lokasi dataran tinggi terdekat dari wilayah pantai atau permukiman pesisir.",
      "Apabila merasakan gempa kuat berdurasi lama (> 30 detik) di pesisir, jadikan itu sinyal untuk segera menjauh ke tempat tinggi.",
      "Siapkan tas siaga bencana keluarga berisi air minum, obat penting, dokumen, dan senter bila beraktivitas di kawasan pesisir.",
      "Pantau terus informasi resmi PVMBG, BMKG, dan BPBD tanpa terpancing rumor atau isu yang belum terverifikasi.",
    ],
  };
}

function buildLandslideProtocol({ hazardModel, selectedEvent }) {
  const active = Boolean(
    selectedEvent ||
      (hazardModel &&
        !/Belum terdapat laporan/i.test(String(hazardModel.subtitle || "")) &&
        !/Tidak Ada Laporan/i.test(String(hazardModel.level || "")))
  );
  const titleDetail =
    selectedEvent?.title ||
    [selectedEvent?.district, selectedEvent?.regency].filter(Boolean).join(", ") ||
    hazardModel?.title ||
    "Pemantauan Gerakan Tanah";

  if (active) {
    return {
      title: "Protokol Tindakan Darurat",
      subtitle: `Panduan tindakan Gerakan Tanah sesuai laporan: ${titleDetail} (MAGMA PVMBG)`,
      badgeLabel: hazardModel?.badge || "Waspada Longsor",
      badgeClass: "bg-[#fdecd4] border border-[#f5cfa0] text-[#b45309]",
      officialNote: "",
      steps: [
        "Segera mengungsi dan jauhi tebing curam, kaki lereng, atau rumah di bawah lereng rawan terutama saat hujan deras turun terus-menerus.",
        "Waspadai tanda awal longsor: retakan baru di tanah/dinding, air keruh merembes dari tebing, tiang atau pohon miring, serta suara gemuruh.",
        "Hindari melintasi jalan terputus maupun lembah alur sungai yang berpotensi dilanda banjir bandang atau aliran bahan rombakan.",
        "Laporkan retakan tanah baru melalui tombol Lapor Kondisi Lapangan dan ikuti jalur aman menuju posko pengungsian desa.",
      ],
    };
  }

  return {
    title: "Protokol Tindakan Darurat",
    subtitle: "Panduan kesiapsiagaan Gerakan Tanah sesuai pantauan MAGMA PVMBG",
    badgeLabel: hazardModel?.level || "Terpantau",
    badgeClass: "bg-[#e8f8ef] border border-[#9ce2be] text-[#0f7d52]",
    officialNote: "",
    steps: [
      "Pantau kondisi lereng di sekitar permukiman apabila hujan intensitas tinggi turun terus-menerus lebih dari 2 jam.",
      "Pastikan saluran air dan drainase di sekitar tebing tetap lancar agar tanah tidak jenuh air dan mudah bergerak.",
      "Kenali jalur evakuasi desa menjauhi tebing curam serta pastikan titik kumpul aman keluarga.",
      "Segera kirim laporan lewat tombol Lapor Kondisi Lapangan bila menemukan retakan tanah atau rembesan air keruh di lereng.",
    ],
  };
}

export function buildEmergencyProtocol({
  hazardKind = "gunung",
  volcano = null,
  hazardModel = null,
  selectedEvent = null,
  loading = false,
} = {}) {
  const normalizedKind = hazardKind === "hoaks" ? "gunung" : hazardKind;
  if (normalizedKind === "gempa") {
    return buildEarthquakeProtocol({ hazardModel, selectedEvent });
  }
  if (normalizedKind === "tsunami") {
    return buildTsunamiProtocol({ hazardModel, selectedEvent });
  }
  if (normalizedKind === "longsor") {
    return buildLandslideProtocol({ hazardModel, selectedEvent });
  }
  return buildVolcanoProtocol({ volcano, hazardModel, loading });
}
