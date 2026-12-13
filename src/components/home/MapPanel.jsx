import { forwardRef } from "react";
import { useApp } from "../../context/AppContext.jsx";
import { MAP_LAYER_BUTTONS } from "../../data/hazards.js";
import { CheckIcon, PlusIcon, WindIcon } from "../common/Icons.jsx";
import { isVolcanoErupting } from "../map/mapLayers.js";
import WargaMap from "../map/WargaMap.jsx";

const MapPanel = forwardRef(function MapPanel(
  {
    onOpenLapor,
    hazardKind = "gunung",
    selectedVolcano = null,
    selectedEventId = null,
    onSelectVolcano,
    onSelectEvent,
    className = "",
  },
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
          h-[420px] sm:h-[540px] lg:h-[600px]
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
          selectedEventId={selectedEventId}
          onSelectVolcano={onSelectVolcano}
          onSelectEvent={onSelectEvent}
        />

        {/* Filter Layer — digeser horizontal di layar sempit */}
        <div className="no-scrollbar absolute top-2.5 left-2.5 right-14 sm:top-3 sm:left-3 z-[400] flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto sm:overflow-visible pb-0.5">
          {MAP_LAYER_BUTTONS.map((b) => {
            const on = mapLayers[b.key];

            return (
              <button
                key={b.key}
                type="button"
                aria-pressed={on}
                onClick={() => toggleMapLayer(b.key)}
                className={`
                  shrink-0 inline-flex items-center gap-1.5
                  px-2.5 sm:px-3 py-1.5 rounded-lg
                  text-[11px] sm:text-xs font-medium border shadow-sm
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
        <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-[400] flex flex-col bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => mapRef.current?.zoom(1)}
            aria-label="Perbesar peta"
            className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center text-slate-700 hover:bg-slate-50 border-b border-slate-200 text-base font-medium cursor-pointer"
          >
            +
          </button>

          <button
            type="button"
            onClick={() => mapRef.current?.zoom(-1)}
            aria-label="Perkecil peta"
            className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center text-slate-700 hover:bg-slate-50 text-base font-medium cursor-pointer"
          >
            −
          </button>
        </div>

        {/* Legenda */}
        <div className="absolute bottom-2 left-2 sm:bottom-3 sm:left-3 z-[400] max-w-[calc(100%-4.5rem)] bg-white/95 backdrop-blur-sm rounded-xl border border-slate-200/90 shadow-sm px-2.5 py-2 sm:px-3.5 sm:py-2.5 text-[10px] sm:text-[11.5px] text-slate-700 space-y-1 sm:space-y-1.5">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-[3px] bg-[#ef4444]/40 border border-[#dc2626] shrink-0" />
            <span>KRB III</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-[3px] bg-[#f59e0b]/40 border border-[#d97706] shrink-0" />
            <span>KRB II</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-slate-300/80 border border-slate-400/50 shrink-0" />
            <span>Sebaran Abu VONA (SW)</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <WindIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-600 shrink-0" />
            <span>Arah Angin</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="w-3.5 h-1 rounded-full bg-[#169b65] shrink-0" />
            <span>Jalur Aman</span>
          </div>

          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="block pt-1 sm:pt-1.5 mt-0.5 sm:mt-1 border-t border-slate-200/80 text-[9px] sm:text-[10px] text-slate-500 hover:text-[#0d7a4f]"
          >
            Peta: © OpenStreetMap contributors
          </a>
        </div>

        {/* CTA Lapor — ikon saja di layar sempit */}
        <button
          type="button"
          onClick={onOpenLapor}
          aria-label="Lapor Kondisi Lapangan"
          className="
            absolute bottom-2 right-2 sm:bottom-3 sm:right-3 z-[400]
            inline-flex items-center justify-center gap-2
            w-11 h-11 sm:w-auto sm:h-auto
            px-0 sm:px-4 py-0 sm:py-2.5
            rounded-full sm:rounded-xl
            bg-[#dc2626] hover:bg-[#b91c1c]
            text-white text-sm font-semibold
            shadow-lg transition-colors cursor-pointer
          "
        >
          <PlusIcon className="w-4 h-4" strokeWidth={2.5} />

          <span className="hidden sm:inline">Lapor Kondisi Lapangan</span>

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
