import {
  HomeIcon,
  PlusIcon,
  SchoolIcon,
} from "../icons/Icons.jsx";
import EvacueeCard from "./EvacueeCard.jsx";

export default function ActionBoard({ shelters, residents, onAdvance, onAdd }) {
  const sorted = [...residents].sort((a, b) => a.priority - b.priority);

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.04)] p-5 sm:p-6 flex flex-col gap-5">
      <div className="space-y-3.5">
        <div>
          <h1 className="text-xl sm:text-[22px] font-bold tracking-tight text-[#17212f]">
            Destana Action Board
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Desa Sumberarum • Status: Level III (Siaga)
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {shelters.map((shelter) => (
              <span
                key={shelter.id}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-slate-200/90 text-xs sm:text-sm font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                {shelter.icon === "school" ? (
                  <SchoolIcon size={16} className="text-slate-500" />
                ) : (
                  <HomeIcon size={16} className="text-slate-500" />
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
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#169b65] hover:bg-[#118355] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <PlusIcon size={16} />
            <span>Tambah Data</span>
          </button>
        </div>
      </div>

      <div className="space-y-3.5">
        {sorted.map((resident) => (
          <EvacueeCard
            key={resident.id}
            resident={resident}
            onAdvance={() => onAdvance(resident.id)}
          />
        ))}
      </div>
    </section>
  );
}
