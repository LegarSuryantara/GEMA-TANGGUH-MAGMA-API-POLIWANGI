import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { MAP_LAYERS } from "../../data/hazards.js";
import { CheckIcon } from "../icons/Icons.jsx";
import {
  balaiPinHtml,
  plumeLabelHtml,
  reportPinHtml,
  volcanoIconHtml,
  windArrowHtml,
  windLabelHtml,
} from "../../lib/mapIcons.js";
import {
  EVACUATION_ROUTE,
  KRB_ZONES,
  PLUME_LABEL_POS,
  RAUNG,
  VONA_CORE,
  VONA_PLUME,
  WIND_ARROWS,
  WIND_LABEL_POS,
} from "../../lib/raungScene.js";
import { useBasemap } from "../../lib/useBasemap.js";
import { useApp } from "../../state/AppContext.jsx";

export default function MapPanel({
  shelters,
  reports,
  onReport,
  queueCount = 0,
  focusSignal = 0,
}) {
  const { offline } = useApp();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const groupsRef = useRef({});
  const [layers, setLayers] = useState({
    krb: true,
    vona: true,
    jalur: true,
  });

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: RAUNG.center,
      zoom: RAUNG.zoom,
      minZoom: 10,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: false,
    });

    mapRef.current = map;
    groupsRef.current = {
      krb: L.layerGroup().addTo(map),
      vona: L.layerGroup().addTo(map),
      jalur: L.layerGroup().addTo(map),
    };

    const resize = () => map.invalidateSize();
    window.addEventListener("resize", resize);
    const timer = setTimeout(() => map.invalidateSize(), 50);

    return () => {
      window.removeEventListener("resize", resize);
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      groupsRef.current = {};
    };
  }, []);

  // OSM saat online, tile desa saat luring / tile gagal dimuat.
  useBasemap(mapRef, offline);

  // Arahkan peta ke rute evakuasi dari kartu Kerentanan Lokasi.
  useEffect(() => {
    if (!focusSignal) return;
    const map = mapRef.current;
    if (!map) return;
    setLayers((current) =>
      current.jalur ? current : { ...current, jalur: true }
    );
    map.flyTo(RAUNG.focus, RAUNG.focusZoom, { duration: 0.6 });
  }, [focusSignal]);

  useEffect(() => {
    const groups = groupsRef.current;
    if (!groups.krb) return;

    groups.krb.clearLayers();
    groups.vona.clearLayers();
    groups.jalur.clearLayers();

    // 1. Zona KRB PVMBG + penanda kawah
    if (layers.krb) {
      KRB_ZONES.forEach((zone) => {
        const circle = L.circle(RAUNG.center, {
          radius: zone.radius,
          color: zone.color,
          weight: zone.weight,
          fillColor: zone.fillColor,
          fillOpacity: zone.fillOpacity,
        });
        if (zone.popup) circle.bindPopup(zone.popup);
        circle.addTo(groups.krb);
      });

      L.marker(RAUNG.center, {
        icon: L.divIcon({
          html: volcanoIconHtml(),
          className: "",
          iconSize: [36, 36],
          iconAnchor: [18, 18],
        }),
      })
        .bindPopup(
          "<strong>Gunung Raung</strong><br/>Status: Level III (Siaga)<br/>Radius bahaya: 5 km"
        )
        .addTo(groups.krb);
    }

    // 2. Sebaran abu VONA + arah angin (barat daya)
    if (layers.vona) {
      L.polygon(VONA_PLUME, {
        color: "#94a3b8",
        weight: 1,
        opacity: 0.35,
        fillColor: "#94a3b8",
        fillOpacity: 0.28,
      }).addTo(groups.vona);

      L.polygon(VONA_CORE, {
        color: "transparent",
        fillColor: "#d97706",
        fillOpacity: 0.14,
      }).addTo(groups.vona);

      WIND_ARROWS.forEach((pos) => {
        L.marker(pos, {
          interactive: false,
          icon: L.divIcon({
            html: windArrowHtml(),
            className: "",
            iconSize: [22, 22],
            iconAnchor: [11, 11],
          }),
        }).addTo(groups.vona);
      });

      L.marker(WIND_LABEL_POS, {
        interactive: false,
        icon: L.divIcon({
          html: windLabelHtml(),
          className: "",
          iconSize: [0, 0],
        }),
      }).addTo(groups.vona);

      L.marker(PLUME_LABEL_POS, {
        interactive: false,
        icon: L.divIcon({
          html: plumeLabelHtml(),
          className: "",
          iconSize: [0, 0],
        }),
      }).addTo(groups.vona);
    }

    // 3. Jalur evakuasi, titik kumpul, dan laporan terverifikasi
    if (layers.jalur) {
      const primary = shelters[0];
      const route = primary
        ? [...EVACUATION_ROUTE, primary.pos]
        : EVACUATION_ROUTE;

      L.polyline(route, {
        color: "#169b65",
        weight: 4,
        opacity: 0.95,
        lineCap: "round",
      }).addTo(groups.jalur);

      if (primary) {
        L.marker(primary.pos, {
          icon: L.divIcon({
            html: balaiPinHtml(primary.name, primary.occupied, primary.capacity),
            className: "",
            iconSize: [0, 0],
          }),
        })
          .bindPopup(
            `<strong>${primary.name}</strong><br/>Kapasitas: ${primary.occupied}/${primary.capacity} jiwa<br/>Titik Kumpul Aman`
          )
          .addTo(groups.jalur);
      }

      reports
        .filter((report) => report.verified)
        .forEach((report) => {
          L.marker(report.pos, {
            icon: L.divIcon({
              html: reportPinHtml(),
              className: "",
              iconSize: [22, 22],
              iconAnchor: [11, 11],
            }),
          })
            .bindPopup(
              `<strong>Laporan Terverifikasi:</strong> ${report.type}<br/>${report.location}`
            )
            .addTo(groups.jalur);
        });
    }
  }, [layers, reports, shelters]);

  const zoom = (delta) => {
    const map = mapRef.current;
    if (map) map.setZoom(map.getZoom() + delta);
  };

  return (
    <div className="lg:col-span-8 flex-1 min-w-0 bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-2.5 flex flex-col">
      <div className="relative w-full h-[460px] sm:h-[540px] lg:h-full lg:min-h-[600px] rounded-xl overflow-hidden border border-slate-200/70">
        <div ref={containerRef} className="w-full h-full z-0" />

        <div className="absolute top-3 left-3 right-14 z-[400] flex flex-wrap items-center gap-2">
          {MAP_LAYERS.map((layer) => {
            const active = layers[layer.id];
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() =>
                  setLayers((current) => ({
                    ...current,
                    [layer.id]: !current[layer.id],
                  }))
                }
                className={
                  active
                    ? "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/95 text-slate-800 border border-slate-200/90 shadow-sm hover:bg-white transition-all cursor-pointer"
                    : "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/70 text-slate-400 border border-slate-200/70 shadow-sm hover:bg-white transition-all cursor-pointer"
                }
              >
                <CheckIcon
                  size={14}
                  className={active ? "text-[#16a36c]" : "opacity-20"}
                />
                <span>{layer.label}</span>
              </button>
            );
          })}
        </div>

        <div className="absolute top-3 right-3 z-[400] flex flex-col bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => zoom(1)}
            aria-label="Perbesar peta"
            className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-50 border-b border-slate-200 text-base font-medium cursor-pointer"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => zoom(-1)}
            aria-label="Perkecil peta"
            className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-50 text-base font-medium cursor-pointer"
          >
            −
          </button>
        </div>

        <div className="absolute bottom-3 left-3 z-[400] bg-white/95 backdrop-blur-sm rounded-xl border border-slate-200/90 shadow-sm px-3.5 py-2.5 text-[11.5px] text-slate-700 space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-[3px] bg-[#ef4444]/40 border border-[#dc2626] shrink-0" />
            <span>KRB III</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-[3px] bg-[#f59e0b]/40 border border-[#d97706] shrink-0" />
            <span>KRB II</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-full bg-slate-300/80 border border-slate-400/50 shrink-0" />
            <span>Sebaran Abu VONA (SW)</span>
          </div>
          <div className="flex items-center gap-2">
            <svg
              className="w-3.5 h-3.5 text-slate-600 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2" />
              <path d="M9.6 4.6A2 2 0 1 1 11 8H2" />
            </svg>
            <span>Arah Angin</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-1 rounded-full bg-[#169b65] shrink-0" />
            <span>Jalur Aman</span>
          </div>
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="block pt-1.5 mt-1 border-t border-slate-200/80 text-[10px] text-slate-500 hover:text-[#0d7a4f]"
          >
            Peta: © OpenStreetMap contributors
          </a>
        </div>

        <button
          type="button"
          onClick={onReport}
          className="absolute bottom-3 right-3 z-[400] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold shadow-lg transition-colors cursor-pointer"
        >
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span>Lapor Kondisi Lapangan</span>
          {queueCount > 0 && (
            <span className="px-1.5 py-0.5 text-[11px] rounded-full bg-white/25 text-white font-bold">
              {queueCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
