import { useApp } from "../../state/AppContext.jsx";
import { CheckIcon, MinusCircleIcon, WarningIcon } from "../icons/Icons.jsx";

export default function RouteStatus() {
  const { reports, shelters } = useApp();
  const verifiedReports = (reports || []).filter((r) => r.verified);
  const primaryShelter = shelters?.[0]?.name || "Posko Utama";

  const dynamicRows = verifiedReports.slice(0, 5).map((r) => {
    const severe = /longsor|putus|meluap/i.test(r.type || "");
    return {
      id: r.id,
      label: `${r.location || "Lokasi Warga"} — ${r.type}`,
      status: severe ? "TERHAMBAT" : "WASPADA",
      row: severe
        ? "bg-[#fdecec] border-[#f8cbcb]"
        : "bg-[#fef3dc] border-[#f3d19c]",
      text: severe ? "text-[#b93838]" : "text-[#9a4d09]",
      Icon: severe ? MinusCircleIcon : WarningIcon,
      iconClass: "stroke-[2.2]",
    };
  });

  const rows = [
    {
      id: "main-route",
      label: `Jalur Utama Desa → ${primaryShelter}`,
      status: verifiedReports.some((r) => /longsor|putus/i.test(r.type || ""))
        ? "PANTAU HAMBATAN"
        : "AMAN TERKENDALI",
      row: "bg-[#eefbf3] border-[#b7e9ce]",
      text: "text-[#0f7d52]",
      Icon: CheckIcon,
      iconClass: "",
    },
    ...dynamicRows,
  ];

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
          {verifiedReports.length > 0
            ? `Live dari ${verifiedReports.length} laporan lapangan terverifikasi`
            : "Belum ada hambatan jalan terverifikasi di server"}
        </p>
      </div>

      <ul className="space-y-2">
        {rows.map(({ id, label, status, row, text, Icon, iconClass }) => (
          <li
            key={id}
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
