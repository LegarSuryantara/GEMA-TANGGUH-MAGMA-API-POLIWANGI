import { useState } from "react";
import { HomeIcon, PlusIcon, TruckIcon, UsersIcon, WarningIcon } from "../icons/Icons.jsx";
import { useApp } from "../../context/AppContext.jsx";
import LogistikModal from "./LogistikModal.jsx";

const TONE_STYLES = {
  amber: { bar: "bg-[#ea7915]", text: "text-[#b45309]" },
  sky: { bar: "bg-[#0284c7]", text: "text-[#0369a1]" },
  green: { bar: "bg-[#169b65]", text: "text-[#0f7d52]" },
  red: { bar: "bg-[#dc2626]", text: "text-[#b91c1c]" },
};

export default function KpiLogistics() {
  const { kpi, logistics } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const openAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setModalOpen(true);
  };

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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[13px] font-semibold text-slate-700">
            Monitor Logistik Posko
          </h3>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#169b65] hover:bg-[#118355] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <PlusIcon size={13} />
            <span>Tambah Logistik</span>
          </button>
        </div>

        {logistics.length === 0 ? (
          <p className="text-xs text-slate-500">
            Belum ada data logistik tersimpan di server. Klik &quot;Tambah Logistik&quot; untuk menambahkan.
          </p>
        ) : (
          logistics.map((item) => {
            const pct =
              item.target > 0
                ? Math.min(100, Math.max(0, Math.round((item.available / item.target) * 100)))
                : 0;
            const style = TONE_STYLES[item.tone] || TONE_STYLES.green;
            const valueText = `${Number(item.available).toLocaleString("id-ID")} / ${Number(
              item.target
            ).toLocaleString("id-ID")} ${item.unit}`;

            return (
              <div key={item.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[12px] sm:text-[12.5px]">
                  <span className="text-slate-700 min-w-0 truncate">
                    {item.name}: <strong>{valueText}</strong>
                    {item.isFleet && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-[10px] font-semibold text-sky-700">
                        Armada
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`font-semibold ${style.text}`}>{pct}%</span>
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                </div>
                <div
                  role="progressbar"
                  aria-label={item.name}
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 rounded-full bg-slate-100 overflow-hidden"
                >
                  <div
                    className={`h-full rounded-full ${style.bar}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      {modalOpen && (
        <LogistikModal initialItem={editingItem} onClose={() => setModalOpen(false)} />
      )}
    </section>
  );
}
