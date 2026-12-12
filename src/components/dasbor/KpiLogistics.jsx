import { HomeIcon, TruckIcon, UsersIcon, WarningIcon } from "../icons/Icons.jsx";
import { useApp } from "../../context/AppContext.jsx";

const LOGISTICS = [
  {
    label: "Masker Debu & N95",
    value: "1.200 / 2.000 pcs",
    pct: 60,
    bar: "bg-[#ea7915]",
    text: "text-[#b45309]",
    aria: "Masker Debu dan N95",
  },
  {
    label: "Air Bersih & Tangki Posko",
    value: "8.500 / 10.000 L",
    pct: 85,
    bar: "bg-[#0284c7]",
    text: "text-[#0369a1]",
    aria: "Air bersih dan tangki posko",
  },
  {
    label: "Selimut & Kasur Lansia",
    value: "240 / 300 unit",
    pct: 80,
    bar: "bg-[#169b65]",
    text: "text-[#0f7d52]",
    aria: "Selimut dan kasur lansia",
  },
  {
    label: "Tabung Oksigen Darurat",
    value: "12 / 15 unit",
    pct: 80,
    bar: "bg-[#169b65]",
    text: "text-[#0f7d52]",
    aria: "Tabung oksigen darurat",
  },
];

export default function KpiLogistics() {
  const { kpi } = useApp();

  const tiles = [
    {
      key: "rentan",
      label: "Warga Rentan",
      value: kpi.rentan.toLocaleString("id-ID"),
      Icon: UsersIcon,
      card: "border-slate-200/90 bg-[#f8fafc]",
      icon: "text-slate-500",
      valueClass: "text-[#17212f]",
    },
    {
      key: "merah",
      label: "Prioritas Merah",
      value: kpi.merah.toLocaleString("id-ID"),
      Icon: WarningIcon,
      card: "border-[#f3b4b4] bg-[#fdecec]",
      icon: "text-[#dc2626]",
      valueClass: "text-[#b93838]",
    },
    {
      key: "posko",
      label: "Posko Aman",
      value: `${kpi.posko.toLocaleString("id-ID")}/${(kpi.poskoCapacity ?? 0).toLocaleString("id-ID")}`,
      Icon: HomeIcon,
      card: "border-[#b7e9ce] bg-[#eefbf3]",
      icon: "text-[#169b65]",
      valueClass: "text-[#0f7d52]",
    },
    {
      key: "armada",
      label: "Armada Siaga",
      value: kpi.armada.toLocaleString("id-ID"),
      Icon: TruckIcon,
      card: "border-slate-200/90 bg-[#f8fafc]",
      icon: "text-[#0284c7]",
      valueClass: "text-[#17212f]",
    },
  ];

  return (
    <section
      aria-labelledby="kpiTitle"
      className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-4 sm:space-y-5"
    >
      <h2 id="kpiTitle" className="sr-only">
        KPI situasi dan monitor logistik posko
      </h2>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
        {tiles.map(({ key, label, value, Icon, card, icon, valueClass }) => (
          <div
            key={key}
            className={`rounded-xl border p-3 sm:p-3.5 space-y-1.5 sm:space-y-2 ${card}`}
          >
            <Icon size={16} className={icon} aria-hidden="true" />
            <p
              className={`text-lg lg:text-xl xl:text-2xl font-bold leading-tight break-words ${valueClass}`}
            >
              {value}
            </p>
            <p className="text-[11px] sm:text-[12px] text-slate-600">{label}</p>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <h3 className="text-[13px] font-semibold text-slate-700">
          Monitor Logistik Posko
        </h3>
        {LOGISTICS.map(({ label, value, pct, bar, text, aria }) => (
          <div key={label} className="space-y-1.5">
            <div className="flex items-start justify-between gap-3 text-[12px] sm:text-[12.5px]">
              <span className="text-slate-700 min-w-0">
                {label}: {value}
              </span>
              <span className={`font-semibold shrink-0 ${text}`}>{pct}%</span>
            </div>
            <div
              role="progressbar"
              aria-label={aria}
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 rounded-full bg-slate-100 overflow-hidden"
            >
              <div
                className={`h-full rounded-full ${bar}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
