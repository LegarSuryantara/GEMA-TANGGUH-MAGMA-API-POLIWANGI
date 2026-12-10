import { HAZARD_DATA, HAZARD_ORDER } from "../../data/hazards.js";
import { HAZARD_ICONS } from "../icons/Icons.jsx";

export default function HazardTabs({ activeId, onChange }) {
  return (
    <div
      className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-1.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5"
      role="tablist"
      aria-label="Jenis bahaya"
    >
      {HAZARD_ORDER.map((key) => {
        const hazard = HAZARD_DATA[key];
        const Icon = HAZARD_ICONS[hazard.icon];
        const active = key === activeId;
        const extra =
          key === "hoaks" ? " col-span-2 sm:col-span-1" : "";

        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(key)}
            className={
              (active
                ? "flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold transition-all bg-[#fdecd4] text-[#b45309] cursor-pointer"
                : "flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-all text-slate-600 hover:bg-slate-50 cursor-pointer") +
              extra
            }
          >
            <Icon size={16} className="shrink-0" />
            <span>{hazard.label}</span>
          </button>
        );
      })}
    </div>
  );
}
