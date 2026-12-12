import { useApp } from "../../context/AppContext.jsx";

const VIEW = {
  menunggu: {
    badge: "Menunggu verifikasi",
    badgeClass: "bg-[#fdecec] text-[#b93838] border-[#f8cbcb]",
    pillClass: "bg-[#dc2626] text-white",
    borderClass: "border-[#f3b4b4]",
  },
  terverifikasi: {
    badge: "Armada #2 menuju lokasi",
    badgeClass: "bg-[#fef6dc] text-[#9a6309] border-[#f4df9b]",
    pillClass: "bg-[#dc2626] text-white",
    borderClass: "border-[#f3b4b4]",
  },
  terjemput: {
    badge: "Sudah dijemput",
    badgeClass: "bg-[#e8f8ef] text-[#0f7d52] border-[#b7e9ce]",
    pillClass: "bg-[#dc2626] text-white",
    borderClass: "border-[#f3b4b4]",
  },
  dibatalkan: {
    badge: "Dibatalkan keluarga",
    badgeClass: "bg-[#f1f3f6] text-slate-600 border-slate-200",
    pillClass: "bg-slate-200 text-slate-600",
    borderClass: "border-slate-200",
  },
};

export default function SosRequestCard() {
  const { sos, verifySos, markSosPicked } = useApp();
  const view = VIEW[sos.status];

  // Kosong saat idle, sama seperti renderSosRequest() di mockup.
  if (!view) return null;

  return (
    <section
      aria-labelledby="sosRequestTitle"
      className={`rounded-2xl bg-white border-2 ${view.borderClass} shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full ${view.pillClass} text-xs font-semibold`}
          >
            SOS Keluarga
          </span>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-medium ${view.badgeClass}`}
          >
            {view.badge}
          </span>
        </div>
        <h3
          id="sosRequestTitle"
          className="text-[16px] sm:text-[17px] font-bold text-[#17212f]"
        >
          Keluarga Dusun Krajan RT 02 / RW 01
        </h3>
        <p className="text-[13px] text-slate-600">
          Koordinat: -8.1612, 114.0184 • Lansia, Kursi Roda • 1 Orang Dewasa, 1
          Anak
        </p>
      </div>

      {sos.status === "menunggu" && (
        <button
          type="button"
          onClick={verifySos}
          className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-[#169b65] hover:bg-[#118355] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer shrink-0"
        >
          Verifikasi &amp; Kirim Armada
        </button>
      )}
      {sos.status === "terverifikasi" && (
        <button
          type="button"
          onClick={markSosPicked}
          className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-[#169b65] hover:bg-[#118355] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer shrink-0"
        >
          Tandai Terjemput
        </button>
      )}
    </section>
  );
}
