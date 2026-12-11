// Ringkasan situasi (sitrep) untuk dasbor relawan.
// Menerima data mentah dari AppContext dan mengembalikan angka ringkas
// sekaligus teks siap salin (format BPBD / WhatsApp).
const formatWaktu = () =>
  new Date().toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });

export function buildSitrep({ kpi, shelters, timeline = [], reports = [] }) {
  const terisi = shelters.reduce((total, shelter) => total + (shelter.occupied || 0), 0);
  const kapasitas = shelters.reduce((total, shelter) => total + (shelter.capacity || 0), 0);
  const menunggu = reports.filter((report) => !report.verified).length;
  const terakhir = timeline[timeline.length - 1]?.time ?? "-";
  const balai = shelters[0];
  const lastEvent = timeline[timeline.length - 1];

  const text = [
    "SITREP GEMA-TANGGUH • Desa Sumberarum",
    `Waktu: ${formatWaktu()} WIB`,
    "Status: Gunung Raung Level III (Siaga)",
    "VONA: ORANGE • Kolom abu 4.500 m ASL • Arah SW",
    `Warga rentan terdata: ${kpi.rentan.toLocaleString("id-ID")}`,
    `Prioritas merah belum dievakuasi: ${kpi.merah.toLocaleString("id-ID")}`,
    `Hunian Balai Desa: ${balai ? `${balai.occupied}/${balai.capacity}` : "-"}`,
    "Akses: Jalur Krajan-Balai Desa AMAN • Kali Setail TERPUTUS • Rowo SIAGA",
    `Laporan lapangan belum terverifikasi: ${menunggu}`,
    lastEvent ? `Kejadian terakhir: ${lastEvent.time} • ${lastEvent.text}` : "",
    "Sumber: MAGMA Indonesia, PVMBG. Bukan kanal peringatan resmi PVMBG.",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    ringkas: `${kpi.rentan} warga rentan terdata · ${kpi.merah} prioritas merah · ${kpi.posko} jiwa di posko.`,
    posko: { jumlah: shelters.length, terisi, kapasitas },
    laporan: { total: reports.length, menunggu },
    terakhir,
    text,
  };
}
