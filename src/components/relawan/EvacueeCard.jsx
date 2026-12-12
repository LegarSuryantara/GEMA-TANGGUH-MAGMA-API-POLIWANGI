import { MapPinIcon, WheelchairIcon } from "../icons/Icons.jsx";

const PRIORITY_TONE = {
  1: {
    badge: "bg-[#ef5b5b] text-white",
    distance: "bg-[#fdecec] text-[#b93838] border-[#f8cbcb]",
  },
  2: {
    badge: "bg-[#e8a822] text-white",
    distance: "bg-[#fef6dc] text-[#9a6309] border-[#f4df9b]",
  },
};

const DEFAULT_TONE = {
  badge: "bg-[#8d97a5] text-white",
  distance: "bg-[#f1f3f6] text-slate-600 border-slate-200",
};

const ACTIONS = {
  pending: {
    label: "Jemput Sekarang",
    className: "bg-[#169b65] hover:bg-[#118355] text-white",
  },
  in_progress: {
    label: "Tandai Selesai",
    className: "bg-[#169b65] hover:bg-[#118355] text-white",
  },
  done: {
    label: "✓ Terevakuasi",
    className: "bg-[#e8f8ef] border border-[#9ce2be] text-[#0f7d52]",
  },
};

export default function EvacueeCard({ resident, onAdvance }) {
  const { name, address, krbZone, priorityScore, priority, distance, tags, status } = resident;
  const tone = PRIORITY_TONE[priority] || DEFAULT_TONE;
  const action = ACTIONS[status];

  return (
    <div
      className={`rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-300/90 transition-colors ${
        status === "done" ? "opacity-75" : ""
      }`}
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${tone.badge}`}
          >
            #{priority} Prioritas{priorityScore !== undefined ? ` • Skor ${priorityScore}` : ""}
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${tone.distance}`}
          >
            <MapPinIcon size={12} />
            {distance}
          </span>
          {krbZone && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
              {krbZone}
            </span>
          )}
        </div>

        <div>
          <div className="text-[16px] sm:text-[17px] font-bold text-[#17212f]">
            {name}
          </div>
          {address && (
            <div className="text-xs text-slate-500 mt-0.5">{address}</div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f4f6f8] border border-slate-200/80 text-xs font-medium text-slate-700"
            >
              {tag === "Kursi Roda" && (
                <WheelchairIcon size={14} className="text-slate-500" />
              )}
              {tag}
            </span>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={onAdvance}
        className={`w-full sm:w-auto px-4 py-2.5 rounded-lg text-sm font-semibold shadow-sm transition-colors cursor-pointer shrink-0 ${action.className}`}
      >
        {action.label}
      </button>
    </div>
  );
}
