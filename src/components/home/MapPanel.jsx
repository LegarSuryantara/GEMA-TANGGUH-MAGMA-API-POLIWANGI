import { forwardRef } from "react";
import { useApp } from "../../context/AppContext.jsx";
import { MAP_LAYER_BUTTONS } from "../../data/hazards.js";
import { CheckIcon, PlusIcon, WindIcon } from "../common/Icons.jsx";
import { isVolcanoErupting } from "../map/mapLayers.js";
import WargaMap from "../map/WargaMap.jsx";

const MapPanel = forwardRef(function MapPanel(
  { onOpenLapor, hazardKind = "gunung", selectedVolcano = null, onSelectVolcano, className = "" },
  mapRef
) {
  const {
    mapLayers,
    toggleMapLayer,
    shelters,
    reports,
    offlineQueueCount,
    volcanoes,
    raungStatus,
    latestEruption,
  } = useApp();

  const selectedCode =
    selectedVolcano?.kind === "gunung" ? selectedVolcano.code : raungStatus?.code || "RAU";
  const activeVolcano =
    volcanoes.find((v) => v.code === selectedCode) || raungStatus || volcanoes[0] || null;
  const isErupting =
    hazardKind === "gunung" && isVolcanoErupting(activeVolcano, latestEruption);

  return (
    <div
      className={`
        relative isolate z-0
        min-w-0 w-full
        bg-white rounded-2xl
        border border-slate-200/90
        shadow-[0_1px_3px_rgba(15,23,42,0.03)]
        p-2.5 flex flex-col
        ${className}
      `}
    >
      {/* Map Container */}
      <div
        className="
          relative isolate z-0
          w-full min-w-0
          h-[460px] sm:h-[540px] lg:h-[600px]
          rounded-xl overflow-hidden
          border border-slate-200/70
        "
      >
        {/* Leaflet Map */}
        <WargaMap
          ref={mapRef}
          layers={mapLayers}
          shelters={shelters}
          reports={reports}
          hazardKind={hazardKind}
          selectedVolcano={selectedVolcano}
          onSelectVolcano={onSelectVolcano}
        />

        {/* Filter Layer */}
        <div className="absolute top-3 left-3 right-14 z-[400] flex flex-wrap items-center gap-2">
          {MAP_LAYER_BUTTONS.map((b) => {
            const on = mapLayers[b.key];

            return (
              <button
                key={b.key}
                type="button"
                aria-pressed={on}
                onClick={() => toggleMapLayer(b.key)}
                className={`
                  inline-flex items-center gap-1.5
                  px-3 py-1.5 rounded-lg
                  text-xs font-medium border shadow-sm
                  hover:bg-white transition-all cursor-pointer
                  ${
                    on
                      ? "bg-white/95 text-slate-800 border-slate-200/90"
                      : "bg-white/70 text-slate-400 border-slate-200/70"
                  }
                `}
              >
                <CheckIcon
                  className={`w-3.5 h-3.5 text-[#16a36c] ${on ? "" : "opacity-20"}`}
                  strokeWidth={2.5}
                />
                <span>{b.label}</span>
              </button>
            );
          })}
        </div>

        {/* Zoom Control */}
        <div className="absolute top-3 right-3 z-[400] flex flex-col bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => mapRef.current?.zoom(1)}
            aria-label="Perbesar peta"
            className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-50 border-b border-slate-200 text-base font-medium cursor-pointer"
          >
            +
          </button>

          <button
            type="button"
            onClick={() => mapRef.current?.zoom(-1)}
            aria-label="Perkecil peta"
            className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-50 text-base font-medium cursor-pointer"
          >
            −
          </button>
        </div>

        {/* Legenda */}
        <div className="absolute bottom-3 left-3 z-[400] bg-white/95 backdrop-blur-sm rounded-xl border border-slate-200/90 shadow-sm px-3.5 py-2.5 text-[11.5px] text-slate-700 space-y-1.5">
          {hazardKind === "gunung" || hazardKind === "hoaks" ? (
            <>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 pb-0.5">
                Status Gunung Api (MAGMA)
              </div>

              {[
                { label: "Level IV: Awas", color: "#dc2626" },
                { label: "Level III: Siaga", color: "#f97316" },
                { label: "Level II: Waspada", color: "#eab308" },
                { label: "Level I: Normal", color: "#16a34a" },
              ].map(({ label, color }) => (
                <div key={label} className="flex items-center gap-2">
                  <svg width="14" height="14" viewBox="0 0 16 16" className="shrink-0" aria-hidden="true">
                    <path d="M8 2L14.5 13.5H1.5L8 2Z" fill={color} stroke="#ffffff" strokeWidth="1" />
                  </svg>
                  <span>{label}</span>
                </div>
              ))}

              {isErupting && (
                <div className="pt-1 mt-1 border-t border-slate-200/80 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 rounded-[3px] bg-[#ef4444]/40 border border-[#dc2626] shrink-0" />
                    <span>Zona KRB (Erupsi Aktif)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 rounded-full bg-slate-300/80 border border-slate-400/50 shrink-0" />
                    <span>Sebaran Abu VONA</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <WindIcon className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                    <span>Arah Angin &amp; Titik Kumpul</span>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 pb-0.5">
                Penanda Bencana MAGMA
              </div>
              {hazardKind === "gempa" && (
                <div className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 rounded-full bg-[#d97706] shrink-0" />
                  <span>Episenter Gempa Bumi</span>
                </div>
              )}
              {hazardKind === "tsunami" && (
                <div className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 rounded-full bg-[#0284c7] shrink-0" />
                  <span>Kajian Potensi Tsunami</span>
                </div>
              )}
              {hazardKind === "longsor" && (
                <div className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 rounded-full bg-[#b45309] shrink-0" />
                  <span>Lokasi Gerakan Tanah</span>
                </div>
              )}
            </>
          )}

          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="block pt-1.5 mt-1 border-t border-slate-200/80 text-[10px] text-slate-500 hover:text-[#0d7a4f]"
          >
            Peta: © OpenStreetMap contributors
          </a>
        </div>

        {/* CTA Lapor */}
        <button
          type="button"
          onClick={onOpenLapor}
          className="
            absolute bottom-3 right-3 z-[400]
            inline-flex items-center gap-2
            px-4 py-2.5 rounded-xl
            bg-[#dc2626] hover:bg-[#b91c1c]
            text-white text-sm font-semibold
            shadow-lg transition-colors cursor-pointer
          "
        >
          <PlusIcon className="w-4 h-4" strokeWidth={2.5} />

          <span>Lapor Kondisi Lapangan</span>

          {offlineQueueCount > 0 && (
            <span
              className="px-1.5 py-0.5 text-[11px] rounded-full bg-white/25 text-white font-bold"
              aria-label={`${offlineQueueCount} laporan dalam antrean luring`}
            >
              {offlineQueueCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
});

export default MapPanel;
