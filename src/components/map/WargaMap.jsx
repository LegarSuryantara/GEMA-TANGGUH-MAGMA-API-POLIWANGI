import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import L from "leaflet";
import { useApp } from "../../context/AppContext.jsx";
import { escapeHtml } from "../../lib/escapeHtml.js";
import { RAUNG } from "../../lib/raungScene.js";
import { useBasemap } from "../../lib/useBasemap.js";
import { renderWargaLayers } from "./mapLayers.js";

// Peta Beranda Warga. Basemap OSM (online) dipasang oleh `useBasemap`.
const WargaMap = forwardRef(function WargaMap(
  { layers, shelters, reports, selectedVolcano = null },
  ref
) {
  const { offline, raungStatus } = useApp();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const groupRef = useRef(null);
  const volcanoLayerRef = useRef(null);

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
    volcanoLayerRef.current = L.layerGroup().addTo(map);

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
      volcanoLayerRef.current = null;
    };
  }, []);

  useBasemap(mapRef, offline);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    renderWargaLayers(group, { layers, shelters, reports, raungStatus, selectedVolcano });
  }, [layers, shelters, reports, raungStatus, selectedVolcano]);

  useEffect(() => {
    const map = mapRef.current;
    const volcanoLayer = volcanoLayerRef.current;
    if (!map || !volcanoLayer) return;

    volcanoLayer.clearLayers();
    if (
      !selectedVolcano ||
      !Number.isFinite(selectedVolcano.latitude) ||
      !Number.isFinite(selectedVolcano.longitude)
    ) {
      return;
    }

    const { code, latitude, longitude, name, levelLabel } = selectedVolcano;
    const sameAsPrimaryRaung = code && raungStatus?.code && code === raungStatus.code;
    if (!sameAsPrimaryRaung) {
      L.circleMarker([latitude, longitude], {
        radius: 9,
        color: "#b91c1c",
        weight: 2.5,
        fillColor: "#f97316",
        fillOpacity: 0.9,
      })
        .bindPopup(
          `<strong>${escapeHtml(name || "Lokasi Bahaya")}</strong><br/><span>${escapeHtml(levelLabel || "Status Resmi MAGMA")}</span>`
        )
        .addTo(volcanoLayer);
    }

    map.flyTo([latitude, longitude], 11, { duration: 0.8 });
  }, [
    raungStatus?.code,
    selectedVolcano?.code,
    selectedVolcano?.latitude,
    selectedVolcano?.longitude,
    selectedVolcano?.name,
    selectedVolcano?.levelLabel,
  ]);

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
