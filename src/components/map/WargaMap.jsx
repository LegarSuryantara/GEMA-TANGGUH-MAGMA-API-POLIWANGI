import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import L from "leaflet";
import { useApp } from "../../context/AppContext.jsx";
import { RAUNG } from "../../lib/raungScene.js";
import { useBasemap } from "../../lib/useBasemap.js";
import { renderWargaLayers } from "./mapLayers.js";

// Peta Beranda Warga. Basemap OSM (online) dipasang oleh `useBasemap`.
const WargaMap = forwardRef(function WargaMap(
  { layers, shelters, reports },
  ref
) {
  const { offline } = useApp();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const groupRef = useRef(null);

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
    groupRef.current = L.layerGroup().addTo(map);

    const resize = () => map.invalidateSize();
    window.addEventListener("resize", resize);
    const timer = setTimeout(() => map.invalidateSize(), 50);

    // Leaflet tidak memantau ukuran kontainer. Saat grid/layout berubah tanpa
    // resize jendela, peta harus dihitung ulang agar tetap tergambar.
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

  useBasemap(mapRef, offline);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    renderWargaLayers(group, { layers, shelters, reports });
  }, [layers, shelters, reports]);

  useImperativeHandle(
    ref,
    () => ({
      zoom: (delta) => {
        const map = mapRef.current;
        if (map) map.setZoom(map.getZoom() + delta);
      },
      flyToRoute: () => {
        const map = mapRef.current;
        if (map) map.flyTo(RAUNG.focus, RAUNG.focusZoom, { duration: 0.6 });
      },
    }),
    []
  );

  return <div ref={containerRef} className="w-full h-full z-0" />;
});

export default WargaMap;
