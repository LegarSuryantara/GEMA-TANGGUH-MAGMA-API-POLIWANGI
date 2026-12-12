import { CheckIcon, MinusCircleIcon, WarningIcon } from "../icons/Icons.jsx";

const ROUTES = [
  {
    label: "Jalur Utama Krajan → Balai Desa",
    status: "AMAN",
    row: "bg-[#eefbf3] border-[#b7e9ce]",
    text: "text-[#0f7d52]",
    Icon: CheckIcon,
    iconClass: "",
  },
  {
    label: "Jalur Utara Kali Setail",
    status: "TERPUTUS (LONGSOR)",
    row: "bg-[#fdecec] border-[#f8cbcb]",
    text: "text-[#b93838]",
    Icon: MinusCircleIcon,
    iconClass: "stroke-[2.2]",
  },
  {
    label: "Jalur Alternatif Dusun Rowo",
    status: "SIAGA (HUJAN ABU)",
    row: "bg-[#fef3dc] border-[#f3d19c]",
    text: "text-[#9a4d09]",
    Icon: WarningIcon,
    iconClass: "stroke-[2.2]",
  },
];

export default function RouteStatus() {
  return (
    <section
      aria-labelledby="routeTitle"
      className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3.5"
    >
      <div className="space-y-0.5">
        <h2 id="routeTitle" className="text-[17px] font-bold text-[#17212f]">
          Status Akses Koridor Jalur Evakuasi
        </h2>
        <p className="text-[12px] text-slate-500">
          Diperbarui 4 menit lalu oleh Relawan Lapangan
        </p>
      </div>

      <ul className="space-y-2">
        {ROUTES.map(({ label, status, row, text, Icon, iconClass }) => (
          <li
            key={label}
            className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 sm:px-3.5 py-2.5 rounded-xl border ${row}`}
          >
            <span className="text-[12.5px] sm:text-[13px] font-medium text-slate-800 leading-snug min-w-0">
              {label}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold shrink-0 ${text}`}
            >
              {status}
              <Icon size={16} className={iconClass} aria-hidden="true" />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
