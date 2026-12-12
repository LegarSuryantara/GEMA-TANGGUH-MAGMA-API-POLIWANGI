import { useState } from "react";
import { TECH_INFO } from "../../data/hazards.js";
import { ChevronIcon, WarningIcon, WindIcon } from "../icons/Icons.jsx";

export default function StatusCard({
  hazard,
  isLiveModel = false,
  loading = false,
  errorMessage = "",
  onSelectVolcano,
}) {
  const [open, setOpen] = useState(false);

  if (loading) {
    return (
      <div className="rounded-2xl bg-[#fffaf2] border border-[#f5d5a8] p-5 space-y-3 animate-pulse">
        <div className="h-4 w-40 bg-amber-200/70 rounded" />
        <div className="h-7 w-56 bg-amber-200/70 rounded" />
        <div className="h-16 w-full bg-amber-100 rounded-xl" />
        <p className="text-xs text-slate-500">
          Memuat data cache resmi MAGMA Indonesia, PVMBG...
        </p>
      </div>
    );
  }

  if (errorMessage && !isLiveModel) {
    return (
      <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 sm:p-5 space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
          <WarningIcon size={16} className="text-amber-700 shrink-0" />
          <span>Data Cache MAGMA Belum Tersedia</span>
        </div>
        <p className="text-xs text-amber-800 leading-relaxed">
          {errorMessage} Pastikan server backend berjalan di port 8084 agar pemantau
          latar belakang menyinkronkan data resmi.
        </p>
        <div className="text-[11px] text-slate-600 pt-1 border-t border-amber-200">
          Sumber: MAGMA Indonesia, PVMBG • Bukan merupakan kanal peringatan resmi PVMBG.
        </div>
      </div>
    );
  }

  const boxTitle = isLiveModel ? hazard.boxTitle : hazard.vonaTitle;
  const badgeText = isLiveModel ? hazard.badge : hazard.vonaBadge;
  const badgeClass = isLiveModel ? hazard.badgeClass : hazard.vonaBadgeClass;
  const noteText = isLiveModel ? hazard.note : hazard.vonaNote;
  const techCoord = isLiveModel ? hazard.tech?.koordinat : TECH_INFO.koordinat;
  const techPeak = isLiveModel ? hazard.tech?.puncak : TECH_INFO.puncak;
  const techRef = isLiveModel ? hazard.tech?.notice : TECH_INFO.hembusan;

  return (
    <div className="rounded-2xl bg-[#fffaf2] border border-[#f5d5a8] shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3.5">
      {/* Peringatan wajib Bab 8.4 apabila data cache kedaluwarsa atau aplikasi luring */}
      {isLiveModel && hazard.stale && (
        <div
          role="status"
          className="rounded-xl bg-amber-100 border border-amber-300 px-3 py-2 flex items-start gap-2 text-xs text-amber-900"
        >
          <WarningIcon size={15} className="text-amber-700 shrink-0 mt-0.5" />
          <span>
            <strong>Data Cache Tersimpan (Tidak Terkini).</strong> Pembaruan
            terakhir: {hazard.fetchedAtLabel}. Periksa status terbaru di{" "}
            <a
              href="https://magma.esdm.go.id"
              target="_blank"
              rel="noreferrer"
              className="underline font-semibold"
            >
              magma.esdm.go.id
            </a>
            .
          </span>
        </div>
      )}

      {isLiveModel && hazard.volcanoOptions?.length > 1 && (
        <div>
          <label
            htmlFor="select-volcano"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1"
          >
            Pilih Gunung Api ({hazard.volcanoOptions.length} terdata di MAGMA)
          </label>
          <select
            id="select-volcano"
            value={hazard.selectedCode || ""}
            onChange={(e) => onSelectVolcano?.(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-amber-300/90 bg-white text-xs sm:text-[13px] font-medium text-slate-800 focus:outline-none focus:border-[#16a36c]"
          >
            {hazard.volcanoOptions.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      )}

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

      <p className="text-[13px] text-slate-700 leading-relaxed whitespace-pre-line max-h-36 overflow-y-auto pr-1">
        {hazard.subtitle}
      </p>

      <div className="rounded-xl bg-[#fef3dc] border border-[#f3d19c] p-3.5 space-y-2.5">
        <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#9a4d09]">
          <WarningIcon size={16} className="shrink-0" />
          <span>{boxTitle}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-0.5">
          <div className="space-y-1">
            <div className="text-[11px] text-slate-600">Status / Indikator</div>
            <span
              className={`inline-block px-2 py-0.5 rounded text-[10.5px] font-bold tracking-wide ${badgeClass}`}
            >
              {badgeText}
            </span>
          </div>
          <div className="space-y-1">
            <div className="text-[11px] text-slate-600">{hazard.m2Label}</div>
            <div className="text-[12.5px] font-bold text-[#17212f] leading-snug">
              {hazard.m2Val}
            </div>
          </div>
          <div className="space-y-1 col-span-2 sm:col-span-1">
            <div className="text-[11px] text-slate-600">{hazard.m3Label}</div>
            <div className="text-[12.5px] font-bold text-[#17212f] flex items-center gap-1 leading-snug">
              {!isLiveModel && <WindIcon size={14} className="text-slate-600 shrink-0" />}
              <span>{hazard.m3Val}</span>
            </div>
          </div>
        </div>

        <p className="text-[12px] text-slate-700 leading-relaxed pt-0.5">
          {noteText}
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
              Metadata &amp; Waktu Rilis Resmi PVMBG
            </div>
            <div className="text-[11.5px] text-slate-600 mt-0.5">
              Diterbitkan:{" "}
              <strong className="text-slate-800">
                {isLiveModel ? hazard.publishedAtLabel : TECH_INFO.updated}
              </strong>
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
              <span>Koordinat</span>
              <span className="font-mono text-slate-800">{techCoord}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span>Detail / Elevasi</span>
              <span className="font-mono text-slate-800">{techPeak}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span>Kode / Nomor Laporan</span>
              <span className="font-mono text-slate-800">{techRef}</span>
            </div>
          </div>
        )}
      </div>

      {/* Atribusi wajib 3 komponen sesuai Ketentuan Teknis Bab 8.1 */}
      <div className="text-[11px] text-slate-600 space-y-0.5 pt-1 border-t border-amber-200/70 leading-relaxed">
        <div>
          <strong>Sumber:</strong> {isLiveModel ? hazard.source : "MAGMA Indonesia, PVMBG"}
        </div>
        <div>
          <strong>Diperbarui (Cache):</strong>{" "}
          {isLiveModel ? hazard.fetchedAtLabel : TECH_INFO.updated}
        </div>
        <div className="text-slate-500">
          {isLiveModel
            ? hazard.disclaimer
            : "Bukan merupakan kanal peringatan resmi PVMBG."}
        </div>
      </div>
    </div>
  );
}
