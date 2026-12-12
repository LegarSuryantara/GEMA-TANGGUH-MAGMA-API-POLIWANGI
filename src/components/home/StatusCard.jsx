import { useState } from "react";
import { TECH_INFO } from "../../data/hazards.js";
import { ChevronIcon, WarningIcon, WindIcon } from "../icons/Icons.jsx";

export default function StatusCard({ hazard }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl bg-[#fffaf2] border border-[#f5d5a8] shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <p className="text-[11px] font-semibold tracking-wider uppercase text-slate-500">
            STATUS RESMI PVMBG
          </p>
          <h1 className="text-lg sm:text-[20px] font-bold text-[#17212f] leading-tight">
            {hazard.title}
          </h1>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold text-xs shrink-0 ${hazard.levelClass}`}
        >
          <WarningIcon size={14} />
          <span>{hazard.level}</span>
        </span>
      </div>

      <p className="text-[13px] text-slate-700 leading-snug">
        {hazard.subtitle}
      </p>

      <div className="rounded-xl bg-[#fef3dc] border border-[#f3d19c] p-3.5 space-y-2.5">
        <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#9a4d09]">
          <WarningIcon size={16} className="shrink-0" />
          <span>{hazard.vonaTitle}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-0.5">
          <div className="space-y-1">
            <div className="text-[11px] text-slate-600">Color code</div>
            <span
              className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold tracking-wide ${hazard.vonaBadgeClass}`}
            >
              {hazard.vonaBadge}
            </span>
          </div>
          <div className="space-y-1">
            <div className="text-[11px] text-slate-600">{hazard.m2Label}</div>
            <div className="text-[13px] font-bold text-[#17212f]">
              {hazard.m2Val}
            </div>
          </div>
          <div className="space-y-1 col-span-2 sm:col-span-1">
            <div className="text-[11px] text-slate-600">{hazard.m3Label}</div>
            <div className="text-[12.5px] font-bold text-[#17212f] flex items-center gap-1">
              <WindIcon size={14} className="text-slate-600 shrink-0" />
              <span>{hazard.m3Val}</span>
            </div>
          </div>
        </div>

        <p className="text-[12px] text-slate-700 leading-relaxed pt-0.5">
          {hazard.vonaNote}
        </p>
      </div>

      <div className="rounded-xl bg-white/90 border border-slate-200/90 overflow-hidden">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <div>
            <div className="text-[13px] font-semibold text-[#17212f]">
              Data Teknis PVMBG
            </div>
            <div className="text-[12px] text-slate-600 mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
              <span>
                Radius Bahaya:{" "}
                <strong className="text-slate-800">{hazard.radius}</strong>
              </span>
              <span>
                Helicorder &amp; CCTV:{" "}
                <strong className="text-slate-800">Aktif</strong>
              </span>
            </div>
          </div>
          <ChevronIcon
            size={16}
            className={`text-slate-500 transition-transform duration-200 shrink-0 ${
              open ? "" : "rotate-180"
            }`}
          />
        </button>

        {open && (
          <div className="px-3.5 pb-3 pt-1 border-t border-slate-100 text-[12px] text-slate-600 space-y-1.5">
            <div className="flex justify-between gap-3">
              <span>Koordinat Kawah</span>
              <span className="font-mono text-slate-800">
                {TECH_INFO.koordinat}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span>Ketinggian Puncak</span>
              <span className="font-mono text-slate-800">
                {TECH_INFO.puncak}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span>Gempa Hembusan (24j)</span>
              <span className="font-mono text-slate-800">
                {TECH_INFO.hembusan}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="text-[11px] text-slate-500">
        Sumber Data: MAGMA Indonesia, PVMBG • Pembaruan: {TECH_INFO.updated}
      </div>
    </div>
  );
}
