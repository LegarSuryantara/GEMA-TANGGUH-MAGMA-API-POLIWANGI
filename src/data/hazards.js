// Data statis untuk prototipe. Ganti dengan hasil fetch dari backend nanti.
// Kelas Tailwind disimpan sebagai string utuh agar terbaca oleh scanner Tailwind.
export const HAZARD_ORDER = ["gunung", "gempa", "tsunami", "longsor", "hoaks"];

export const HAZARD_DATA = {
  gunung: {
    id: "gunung",
    label: "Gunung Api",
    icon: "volcano",
    title: "Gunung Raung",
    level: "Level III (Siaga)",
    levelClass: "bg-[#fdecd4] border border-[#f5cfa0] text-[#b45309]",
    subtitle:
      "Masyarakat tidak beraktivitas dalam radius 5 km dari kawah puncak...",
    vonaTitle: "Peringatan Abu Vulkanik (VONA)",
    vonaBadge: "VONA: ORANGE",
    vonaBadgeClass: "bg-[#ea7915] text-white",
    m2Label: "Kolom Abu",
    m2Val: "4.500 m ASL",
    m3Label: "Arah Angin & Sebaran",
    m3Val: "Ke Barat Daya (SW)",
    vonaNote:
      "Potensi hujan abu di Desa Sumberarum & sekitarnya. Siapkan pelindung pernapasan.",
    radius: "5 km",
  },
  gempa: {
    id: "gempa",
    label: "Gempa Bumi",
    icon: "pulse",
    title: "Sesar Jawa Timur",
    level: "M 5,2 (Waspada)",
    levelClass: "bg-[#fef3c7] border border-[#f4df9b] text-[#92400e]",
    subtitle:
      "Getaran dirasakan III MMI di Banyuwangi & Bondowoso. Waspada gempa susulan.",
    vonaTitle: "Informasi Gempabumi Terkini",
    vonaBadge: "SKALA III MMI",
    vonaBadgeClass: "bg-[#d97706] text-white",
    m2Label: "Kedalaman",
    m2Val: "14 km",
    m3Label: "Potensi Tsunami",
    m3Val: "Tidak Berpotensi",
    vonaNote:
      "Periksa kondisi struktur bangunan sebelum kembali masuk ke dalam rumah.",
    radius: "18 km",
  },
  tsunami: {
    id: "tsunami",
    label: "Tsunami",
    icon: "wave",
    title: "Pesisir Selatan Banyuwangi",
    level: "Level I (Normal)",
    levelClass: "bg-[#e0f2fe] border border-[#bae6fd] text-[#0369a1]",
    subtitle:
      "Pemantauan pasang surut laut & buoy tsunami dalam kondisi normal.",
    vonaTitle: "Status Peringatan Dini Tsunami",
    vonaBadge: "NORMAL",
    vonaBadgeClass: "bg-[#0284c7] text-white",
    m2Label: "Tinggi Gelombang",
    m2Val: "0,7 m",
    m3Label: "Status Buoy",
    m3Val: "Aktif Terpantau",
    vonaNote:
      "Tidak ada ancaman gelombang tsunami saat ini. Tetap ikuti info resmi BMKG.",
    radius: "2 km",
  },
  longsor: {
    id: "longsor",
    label: "Gerakan Tanah",
    icon: "slope",
    title: "Lereng Sumberarum",
    level: "Siaga Longsor",
    levelClass: "bg-[#fee2e2] border border-[#fecaca] text-[#b91c1c]",
    subtitle:
      "Curah hujan intensitas tinggi di lereng barat daya meningkatkan kerentanan tebing.",
    vonaTitle: "Peringatan Gerakan Tanah",
    vonaBadge: "ZONA MERAH",
    vonaBadgeClass: "bg-[#dc2626] text-white",
    m2Label: "Curah Hujan",
    m2Val: "82 mm/jam",
    m3Label: "Kondisi Lereng",
    m3Val: "Tanah Jenuh",
    vonaNote:
      "Warga di dekat tebing curam diimbau mewaspadai retakan tanah baru.",
    radius: "3 km",
  },
  hoaks: {
    id: "hoaks",
    label: "Klarifikasi Anti-Hoaks",
    icon: "ban",
  },
};

export const MAP_LAYERS = [
  { id: "krb", label: "Sebaran Gunung Api (MAGMA)" },
  { id: "vona", label: "Sebaran Abu VONA & Arah Angin" },
  { id: "jalur", label: "Jalur & Titik Kumpul Desa" },
];

// Tombol filter layer peta (dipakai MapPanel).
export const MAP_LAYER_BUTTONS = MAP_LAYERS.map(({ id, label }) => ({
  key: id,
  label,
}));

export const TECH_INFO = {
  koordinat: "-8.1258, 114.0422",
  puncak: "3.332 mdpl",
  hembusan: "14 kejadian",
  updated: "10 Des 2026, 11:30 WIB",
};
