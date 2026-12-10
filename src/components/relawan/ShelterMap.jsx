import { useEffect, useRef } from "react";
import L from "leaflet";
import {
  plumeLabelHtml,
  shelterPinHtml,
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

export default function ShelterMap({ shelters }) {
  const { offline } = useApp();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const groupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: RAUNG.focus,
      zoom: 11,
      minZoom: 10,
      maxZoom: 18,
      zoomControl: false,
    });

    mapRef.current = map;
    groupRef.current = L.layerGroup().addTo(map);

    const resize = () => map.invalidateSize();
    window.addEventListener("resize", resize);
    const timer = setTimeout(() => map.invalidateSize(), 60);

    return () => {
      window.removeEventListener("resize", resize);
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      groupRef.current = null;
    };
  }, []);

  // OSM saat online, tile desa saat luring / tile gagal dimuat.
  useBasemap(mapRef, offline);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    group.clearLayers();

    // 1. Zona KRB PVMBG
    KRB_ZONES.forEach((zone) => {
      L.circle(RAUNG.center, {
        radius: zone.radius,
        color: zone.color,
        weight: zone.weight,
        fillColor: zone.fillColor,
        fillOpacity: zone.fillOpacity,
      }).addTo(group);
    });

    // 2. Sebaran abu VONA + arah angin
    L.polygon(VONA_PLUME, {
      color: "#94a3b8",
      weight: 1,
      opacity: 0.35,
      fillColor: "#94a3b8",
      fillOpacity: 0.28,
    }).addTo(group);

    L.polygon(VONA_CORE, {
      color: "transparent",
      fillColor: "#d97706",
      fillOpacity: 0.14,
    }).addTo(group);

    WIND_ARROWS.forEach((pos) => {
      L.marker(pos, {
        interactive: false,
        icon: L.divIcon({
          html: windArrowHtml(),
          className: "",
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        }),
      }).addTo(group);
    });

    L.marker(WIND_LABEL_POS, {
      interactive: false,
      icon: L.divIcon({ html: windLabelHtml(), className: "", iconSize: [0, 0] }),
    }).addTo(group);

    L.marker(PLUME_LABEL_POS, {
      interactive: false,
      icon: L.divIcon({ html: plumeLabelHtml(), className: "", iconSize: [0, 0] }),
    }).addTo(group);

    // 3. Jalur evakuasi menuju posko utama
    const primary = shelters[0];
    const route = primary
      ? [...EVACUATION_ROUTE, primary.pos]
      : EVACUATION_ROUTE;

    L.polyline(route, {
      color: "#169b65",
      weight: 3.5,
      opacity: 0.95,
      lineCap: "round",
    }).addTo(group);

    // 4. Titik kumpul / posko
    shelters.forEach((shelter, index) => {
      L.marker(shelter.pos, {
        icon: L.divIcon({
          html: shelterPinHtml(shelter, index === 0),
          className: "",
          iconSize: [0, 0],
        }),
      })
        .bindPopup(
          `<strong>${shelter.name}</strong><br/>Terisi: ${shelter.occupied}/${shelter.capacity} • Status: ${shelter.status}`
        )
        .addTo(group);
    });
  }, [shelters]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.03)] p-2.5">
      <div className="relative w-full h-[310px] sm:h-[340px] rounded-xl overflow-hidden border border-slate-200/70">
        <div ref={containerRef} className="w-full h-full z-0" />
      </div>
    </div>
  );
}
