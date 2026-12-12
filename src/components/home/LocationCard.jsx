import { useApp } from "../../context/AppContext.jsx";
import { VILLAGE_CENTER } from "../../data/relawan.js";
import { CrosshairIcon, MapPinIcon } from "../icons/Icons.jsx";

function haversineKm([lat1, lng1], [lat2, lng2]) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

export default function LocationCard({ onFocusRoute }) {
  const { raungStatus, notifZoneLabel, hazardsLoading, shelters } = useApp();

  const hasCoords =
    Number.isFinite(Number(raungStatus?.latitude)) &&
    Number.isFinite(Number(raungStatus?.longitude));

  const distanceLabel = hasCoords
    ? `${haversineKm(VILLAGE_CENTER, [
        Number(raungStatus.latitude),
        Number(raungStatus.longitude),
      ])
        .toFixed(1)
        .replace(".", ",")} km dari Kawah ${raungStatus.name || "Raung"}`
    : hazardsLoading
      ? "Menghitung jarak dari data MAGMA..."
      : "Koordinat gunung menunggu koneksi API";

  const statusText = raungStatus?.levelLabel
    ? `${raungStatus.levelLabel}${notifZoneLabel ? ` • ${notifZoneLabel}` : ""}`
    : notifZoneLabel || "Menunggu sinkronisasi MAGMA Indonesia, PVMBG";

  const primaryShelter = shelters?.[0]?.name || "Posko Utama Desa";
  const recommendationText =
    raungStatus?.report?.recommendation ||
    (raungStatus?.levelSince
      ? `Status resmi tercatat sejak ${raungStatus.levelSince}. Siapkan rute ke ${primaryShelter} dan ikuti arahan resmi PVMBG.`
      : "Hubungkan ke backend API untuk memperoleh jarak dan rekomendasi resmi dari MAGMA Indonesia, PVMBG.");

  return (
    <div className="rounded-2xl bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-[#17212f]">
        <MapPinIcon size={16} className="text-slate-700 shrink-0" />
        <span>Kerentanan Lokasi Desa (Berbasis API MAGMA)</span>
      </div>

      <div className="space-y-0.5">
        <div className="text-[15px] font-bold text-[#17212f]">{distanceLabel}</div>
        <div className="text-xs font-semibold text-[#0f7d52]">{statusText}</div>
      </div>

      <p className="text-[13px] text-slate-600 leading-relaxed whitespace-pre-line max-h-24 overflow-y-auto">
        {recommendationText}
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
