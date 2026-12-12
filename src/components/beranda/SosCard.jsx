import { useApp } from "../../context/AppContext.jsx";
import { BroadcastIcon } from "../icons/Icons.jsx";

const STATUS_TEXT = {
  menunggu:
    "Menunggu verifikasi relawan • Permintaan sudah masuk ke Dasbor Relawan",
  terverifikasi: "Terverifikasi relawan • Armada #2 menuju lokasi (320 m)",
  terjemput: "Sudah dijemput • Keluarga dibawa ke Balai Desa",
  dibatalkan: "Permintaan SOS dibatalkan oleh keluarga",
};

const TAGS = ["Lansia", "Kursi Roda", "1 Orang Dewasa, 1 Anak"];

export default function SosCard() {
  const { sos, isSosAktif, sendSos, cancelSos } = useApp();
  const cancelled = sos.status === "dibatalkan";

  return (
    <section
      id="sosCard"
      aria-labelledby="sosTitle"
      className="rounded-2xl bg-white border-2 border-[#f3b4b4] shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3.5"
    >
      <div className="space-y-0.5">
        <p className="text-[11px] font-semibold tracking-wider uppercase text-[#b42323]">
          Tombol SOS Keluarga
        </p>
        <h2
          id="sosTitle"
          className="text-[17px] font-bold text-[#17212f] leading-tight"
        >
          Minta Jemput Evakuasi
        </h2>
        <p className="text-[13px] text-slate-600 pt-0.5">
          Dusun Krajan RT 02 / RW 01 • Koordinat: -8.1612, 114.0184
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TAGS.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#f4f6f8] border border-slate-200/80 text-xs font-medium text-slate-700"
          >
            {tag}
          </span>
        ))}
      </div>

      {sos.status !== "idle" && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-lg border px-3 py-2 text-[13px] font-medium ${
            cancelled
              ? "bg-slate-100 border-slate-200 text-slate-600"
              : "bg-[#fdecec] border-[#f8cbcb] text-[#b93838]"
          }`}
        >
          {STATUS_TEXT[sos.status]}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {!isSosAktif && (
          <button
            type="button"
            onClick={sendSos}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
          >
            <BroadcastIcon size={16} />
            <span>Kirim SOS / Minta Jemput</span>
          </button>
        )}
        {isSosAktif && (
          <button
            type="button"
            onClick={cancelSos}
            className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors cursor-pointer"
          >
            Batalkan SOS
          </button>
        )}
      </div>
    </section>
  );
}
