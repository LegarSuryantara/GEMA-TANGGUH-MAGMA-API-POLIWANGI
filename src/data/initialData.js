// Data awal prototipe. Sumber utama tetap data/relawan.js.
export {
  INITIAL_SHELTERS,
  INITIAL_RESIDENTS,
  INITIAL_REPORTS,
} from "./relawan.js";

// Riwayat aktivitas awal untuk dasbor relawan & ringkasan sitrep.
export const INITIAL_TIMELINE = [
  {
    time: "11:30 WIB",
    text: "VONA Orange terbit (kolom abu 4.500 m)",
    tone: "amber",
  },
  {
    time: "11:42 WIB",
    text: "Laporan warga: Jalan Kali Setail terputus longsor",
    tone: "red",
  },
  {
    time: "11:55 WIB",
    text: "Penjemputan prioritas #1 (Mbah Suyati) berhasil",
    tone: "green",
  },
  {
    time: "12:02 WIB",
    text: "Distribusi masker ke Dusun Sumberarum selesai",
    tone: "green",
  },
];
