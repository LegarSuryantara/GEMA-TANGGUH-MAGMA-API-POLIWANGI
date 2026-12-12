import { useApp } from "../../context/AppContext.jsx";
import { CopyIcon } from "../icons/Icons.jsx";

const TONE = {
  red: "#dc2626",
  amber: "#ea7915",
  green: "#16a36c",
  slate: "#94a3b8",
};

export default function TimelineSitrep() {
  const { timeline, sitrep, copySitrep } = useApp();

  return (
    <section
      aria-labelledby="timelineTitle"
      className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="timelineTitle"
          className="text-[17px] font-bold text-[#17212f]"
        >
          Kronologi Kejadian
        </h2>
        <span className="text-xs font-semibold text-slate-500">
          Generator SitRep BPBD
        </span>
      </div>

      <ol className="border-l-2 border-slate-200 ml-1.5 pl-4 space-y-3.5">
        {timeline.length === 0 ? (
          <li className="text-xs text-slate-500">
            Belum ada aktivitas lapangan tercatat pada sesi ini.
          </li>
        ) : (
          timeline.map((item, index) => (
            <li key={`${item.time}-${index}`} className="relative pl-5">
              <span
                className="absolute -left-[17px] top-1 w-3 h-3 rounded-full ring-4 ring-white"
                style={{ backgroundColor: TONE[item.tone] ?? TONE.slate }}
              />
              <p className="text-[11px] font-semibold text-slate-500">
                {item.time}
              </p>
              <p className="text-[13px] text-slate-800 leading-snug">
                {item.text}
              </p>
            </li>
          ))
        )}
      </ol>

      <div className="rounded-xl bg-[#f4f6f8] border border-slate-200/80 p-3.5 space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Pratinjau SitRep
        </p>
        <pre className="whitespace-pre-wrap break-words text-[11px] sm:text-[12px] leading-relaxed text-slate-700 font-mono">
          {sitrep.text}
        </pre>
      </div>

      <button
        type="button"
        onClick={copySitrep}
        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 sm:px-4 rounded-xl bg-[#169b65] hover:bg-[#118355] text-white text-[13px] sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer"
      >
        <CopyIcon size={16} aria-hidden="true" />
        <span>Salin Laporan Situasi (SitRep) Format BPBD / WA</span>
      </button>
    </section>
  );
}
