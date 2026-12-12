import { useEffect, useRef } from "react";
import L from "leaflet";
import { RAUNG } from "../../lib/raungScene.js";
import { useBasemap } from "../../lib/useBasemap.js";
import { useApp } from "../../state/AppContext.jsx";
import { renderRelawanLayers } from "../map/mapLayers.js";

export default function ShelterMap({ shelters, framed = true }) {
  const { offline, volcanoes, raungStatus, latestEruption } = useApp();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const groupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: RAUNG.focus,
      zoom: 11,
      minZoom: 4,
      maxZoom: 18,
      zoomControl: false,
    });

    mapRef.current = map;
    groupRef.current = L.layerGroup().addTo(map);

    const resize = () => map.invalidateSize();
    window.addEventListener("resize", resize);
    const timer = setTimeout(() => map.invalidateSize(), 60);

    // Peta ikut menyesuaikan saat kontainer berubah ukuran (mis. grid diubah).
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => map.invalidateSize())
        : null;
    observer?.observe(containerRef.current);

    return () => {
      observer?.disconnect();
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

    renderRelawanLayers(group, { shelters, volcanoes, raungStatus, latestEruption });
  }, [shelters, volcanoes, raungStatus, latestEruption]);

  // Tanpa frame: dipakai saat induk sudah menyediakan kartu & ukuran peta.
  if (!framed) {
    return <div ref={containerRef} className="w-full h-full z-0" />;
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.03)] p-2.5">
      <div className="relative w-full h-[310px] sm:h-[340px] rounded-xl overflow-hidden border border-slate-200/70">
        <div ref={containerRef} className="w-full h-full z-0" />
      </div>
    </div>
  );
}
