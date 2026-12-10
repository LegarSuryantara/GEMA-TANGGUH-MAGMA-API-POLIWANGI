import { CrosshairIcon, MapPinIcon } from "../icons/Icons.jsx";

export default function LocationCard({ onFocusRoute }) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-[#17212f]">
        <MapPinIcon size={16} className="text-slate-700 shrink-0" />
        <span>Kerentanan Lokasi Anda (/my-location)</span>
      </div>

      <div className="text-[15px] font-bold text-[#17212f]">
        Jarak: 6,4 km • Zona KRB II
      </div>

      <p className="text-[13px] text-slate-600 leading-relaxed">
        Arah angin membawa abu vulkanik ke Barat Daya (posisi Anda). Siapkan
        masker basah, evakuasi ke Balai Desa.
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
