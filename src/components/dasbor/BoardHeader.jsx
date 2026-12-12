import { PlusIcon, SchoolIcon, TentIcon } from "../icons/Icons.jsx";
import { useApp } from "../../context/AppContext.jsx";

export default function BoardHeader({ onAdd }) {
  const { shelters, raungStatus, hazardsLoading, lastSyncedAt, refreshDashboard } = useApp();
  const volcanoLabel = raungStatus?.name ? `Gunung ${raungStatus.name}` : "Gunung Raung";
  const statusText = raungStatus?.levelLabel
    ? `${volcanoLabel}: ${raungStatus.levelLabel} (MAGMA Indonesia, PVMBG)`
    : hazardsLoading
      ? "Memuat status resmi MAGMA Indonesia, PVMBG..."
      : "Status resmi menunggu sinkronisasi MAGMA Indonesia, PVMBG";

  const syncedLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "-";

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.04)] p-4 sm:p-6 space-y-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-lg sm:text-[22px] font-bold tracking-tight text-[#17212f]">
            Destana Action Board
          </h1>
          <p className="text-[13px] sm:text-sm text-slate-500 mt-0.5">
            Desa Sumberarum • {statusText}
          </p>
        </div>

        <button
          type="button"
          onClick={refreshDashboard}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f4f6f8] hover:bg-slate-200/80 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <span className="w-2 h-2 rounded-full bg-[#16a36c]" />
          <span>Live • Segarkan ({syncedLabel})</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {shelters.map((shelter) => (
            <span
              key={shelter.id}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-white border border-slate-200/90 text-[11px] sm:text-sm font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              {shelter.icon === "school" ? (
                <SchoolIcon size={16} className="text-amber-600" />
              ) : (
                <TentIcon size={16} className="text-amber-600" />
              )}
              <span>
                {shelter.name}: <strong>{shelter.occupied}/{shelter.capacity}</strong>
              </span>
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={onAdd}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-lg bg-[#169b65] hover:bg-[#118355] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
        >
          <PlusIcon size={16} />
          <span>Tambah Data</span>
        </button>
      </div>
    </section>
  );
}
