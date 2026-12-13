import { useApp } from "../../state/AppContext.jsx";
import { formatSosPeople } from "../../lib/sosUtils.js";
import { MapPinIcon } from "../icons/Icons.jsx";

const VIEW = {
  menunggu: {
    badge: "Menunggu verifikasi",
    badgeClass: "bg-[#fdecec] text-[#b93838] border-[#f8cbcb]",
    pillClass: "bg-[#dc2626] text-white",
    borderClass: "border-[#f3b4b4]",
  },
  terverifikasi: {
    badge: "Armada menuju lokasi",
    badgeClass: "bg-[#fef6dc] text-[#9a6309] border-[#f4df9b]",
    pillClass: "bg-[#dc2626] text-white",
    borderClass: "border-[#f3b4b4]",
  },
  terjemput: {
    badge: "Sudah dijemput",
    badgeClass: "bg-[#e8f8ef] text-[#0f7d52] border-[#b7e9ce]",
    pillClass: "bg-[#169b65] text-white",
    borderClass: "border-[#b7e9ce]",
  },
  dibatalkan: {
    badge: "Dibatalkan pengirim",
    badgeClass: "bg-[#f1f3f6] text-slate-600 border-slate-200",
    pillClass: "bg-slate-200 text-slate-600",
    borderClass: "border-slate-200",
  },
};

export default function SosRequestCard() {
  const { sos, sosList, verifySos, markSosPicked } = useApp();

  const items =
    Array.isArray(sosList) && sosList.length > 0
      ? sosList.filter(
          (item) => item.status === "menunggu" || item.status === "terverifikasi"
        )
      : VIEW[sos?.status]
        ? [sos]
        : [];

  if (items.length === 0) return null;

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const view = VIEW[item.status];
        if (!view) return null;

        const coordText =
          Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lng))
            ? `${Number(item.lat).toFixed(4)}, ${Number(item.lng).toFixed(4)}`
            : "-8.1612, 114.0184";
        const tags = Array.isArray(item.tags) ? item.tags : [];
        const peopleLabel = formatSosPeople(item.peopleCount);

        return (
          <section
            key={item.id || idx}
            aria-labelledby={`sosRequestTitle-${item.id || idx}`}
            className={`rounded-2xl bg-white border-2 ${view.borderClass} shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
          >
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full ${view.pillClass} text-xs font-semibold`}
                >
                  SOS Keluarga{item.id ? ` #${item.id}` : ""}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-medium ${view.badgeClass}`}
                >
                  {view.badge}
                </span>
                {peopleLabel && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
                    {peopleLabel}
                  </span>
                )}
              </div>

              <h3
                id={`sosRequestTitle-${item.id || idx}`}
                className="text-[16px] sm:text-[17px] font-bold text-[#17212f]"
              >
                {item.name || "Warga Darurat"}
              </h3>

              <div className="flex items-start gap-1.5 rounded-lg bg-[#f8fafc] border border-slate-200/80 px-2.5 py-1.5 text-[12.5px] text-slate-700">
                <MapPinIcon size={14} className="text-[#dc2626] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-800">Patokan / Lokasi: </span>
                  {item.address ? (
                    <span className="font-medium text-slate-900">{item.address}</span>
                  ) : (
                    <span className="italic text-slate-500">
                      Belum ditulis — ikuti koordinat GPS perangkat
                    </span>
                  )}
                </div>
              </div>

              <p className="text-[12.5px] text-slate-600">
                Koordinat GPS: <span className="font-mono">{coordText}</span>
              </p>

              <div className="flex flex-wrap gap-1.5">
                {tags.length > 0 ? (
                  tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700"
                    >
                      {tag}
                    </span>
                  ))
                ) : (
                  <span className="text-xs italic text-slate-500">
                    Dikirim cepat 1-klik tanpa detail kondisi — segera cek lokasi GPS
                  </span>
                )}
              </div>
            </div>

            {item.status === "menunggu" && (
              <button
                type="button"
                onClick={() => verifySos(item.id)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-[#169b65] hover:bg-[#118355] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer shrink-0"
              >
                Verifikasi &amp; Kirim Armada
              </button>
            )}
            {item.status === "terverifikasi" && (
              <button
                type="button"
                onClick={() => markSosPicked(item.id)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-[#169b65] hover:bg-[#118355] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer shrink-0"
              >
                Tandai Terjemput
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}
