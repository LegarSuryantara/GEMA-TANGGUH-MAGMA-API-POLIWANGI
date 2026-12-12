// Ringkasan situasi (sitrep) untuk dasbor relawan.
// Mengambil data resmi gunung acuan dari MAGMA (tanpa mengubah status resmi)
// serta angka ringkas & teks siap salin format BPBD / WhatsApp.
const formatWaktu = () =>
  new Date().toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });

export function buildSitrep({
  kpi,
  shelters = [],
  timeline = [],
  reports = [],
  raungStatus = null,
  latestEruption = null,
} = {}) {
  const terisi = shelters.reduce((total, shelter) => total + (shelter.occupied || 0), 0);
  const kapasitas = shelters.reduce((total, shelter) => total + (shelter.capacity || 0), 0);
  const menunggu = reports.filter((report) => !report.verified).length;
  const terakhir = timeline[timeline.length - 1]?.time ?? "-";
  const balai = shelters[0];
  const lastEvent = timeline[timeline.length - 1];

  const safeKpi = {
    rentan: Number(kpi?.rentan ?? 0),
    merah: Number(kpi?.merah ?? 0),
    posko: Number(kpi?.posko ?? 0),
  };

  const statusLine = raungStatus?.levelLabel
    ? `Status: ${raungStatus.name || "Gunung Raung"} ${raungStatus.levelLabel} (MAGMA PVMBG)`
    : "Status: Menunggu sinkronisasi resmi MAGMA Indonesia, PVMBG";

  const eruptionLine = latestEruption
    ? `VEN Terakhir: ${latestEruption.volcanoName || "-"} • ${latestEruption.levelLabel || "MAGMA"}`
    : raungStatus?.hasVona
      ? "VONA: Tersedia pada publikasi resmi MAGMA"
      : "VONA: Tidak ada VONA aktif tercatat pada cache";

  const text = [
    "SITREP GEMA-TANGGUH • Desa Sumberarum",
    `Waktu: ${formatWaktu()} WIB`,
    statusLine,
    eruptionLine,
    `Warga rentan terdata: ${safeKpi.rentan.toLocaleString("id-ID")}`,
    `Prioritas merah belum dievakuasi: ${safeKpi.merah.toLocaleString("id-ID")}`,
    `Hunian Posko Utama: ${balai ? `${balai.occupied}/${balai.capacity}` : "-"}`,
    `Laporan lapangan belum terverifikasi: ${menunggu}`,
    lastEvent ? `Kejadian terakhir: ${lastEvent.time} • ${lastEvent.text}` : "",
    "Sumber: MAGMA Indonesia, PVMBG. Bukan merupakan kanal peringatan resmi PVMBG.",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    ringkas: `${safeKpi.rentan} warga rentan terdata · ${safeKpi.merah} prioritas merah · ${safeKpi.posko} jiwa di posko.`,
    posko: { jumlah: shelters.length, terisi, kapasitas },
    laporan: { total: reports.length, menunggu },
    terakhir,
    text,
  };
}
