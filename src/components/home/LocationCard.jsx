import { useApp } from "../../state/AppContext.jsx";
import { buildLocationCardModel } from "../../lib/locationView.js";
import { CrosshairIcon, MapPinIcon } from "../icons/Icons.jsx";

export default function LocationCard({ onFocusRoute, activeVolcano = null }) {
  const { raungStatus, notifZoneLabel, hazardsLoading, shelters } = useApp();
  const model = buildLocationCardModel({
    activeVolcano,
    raungStatus,
    notifZoneLabel,
    hazardsLoading,
    shelters,
  });

  return (
    <div className="rounded-2xl bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-[#17212f]">
        <MapPinIcon size={16} className="text-slate-700 shrink-0" />
        <span>Kerentanan Lokasi Desa (Berbasis API MAGMA)</span>
      </div>

      <div className="space-y-0.5">
        <div className="text-[15px] font-bold text-[#17212f]">{model.distanceLabel}</div>
        <div className={`text-xs font-semibold ${model.statusClass}`}>{model.statusText}</div>
      </div>

      <p className="text-[13px] text-slate-600 leading-relaxed whitespace-pre-line max-h-24 overflow-y-auto">
        {model.recommendationText}
      </p>

      <button
        type="button"
        onClick={onFocusRoute}
        className="w-full py-2.5 px-4 rounded-xl bg-[#169b65] hover:bg-[#118355] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
      >
        <CrosshairIcon size={16} />
        <span>Arahkan ke Titik Kumpul Aman</span>
      </button>
    </div>
  );
}
