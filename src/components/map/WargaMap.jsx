import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import L from "leaflet";
import { useApp } from "../../context/AppContext.jsx";
import { escapeHtml } from "../../lib/escapeHtml.js";
import { hazardEventIconHtml } from "../../lib/mapIcons.js";
import { RAUNG } from "../../lib/raungScene.js";
import { useBasemap } from "../../lib/useBasemap.js";
import { renderWargaLayers } from "./mapLayers.js";

// Peta Beranda Warga. Basemap OSM (online) dipasang oleh `useBasemap`.
const WargaMap = forwardRef(function WargaMap(
  { layers, shelters, reports, selectedVolcano = null, onSelectVolcano },
  ref
) {
  const { offline, volcanoes, raungStatus } = useApp();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const groupRef = useRef(null);
  const eventLayerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: RAUNG.center,
      zoom: 10,
      minZoom: 4,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: false,
    });

    mapRef.current = map;
    groupRef.current = L.layerGroup().addTo(map);
    eventLayerRef.current = L.layerGroup().addTo(map);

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
      eventLayerRef.current = null;
    };
  }, []);

  useBasemap(mapRef, offline);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    renderWargaLayers(group, {
      layers,
      shelters,
      reports,
      volcanoes,
      raungStatus,
      selectedVolcano,
      onSelectVolcano,
    });
  }, [layers, shelters, reports, volcanoes, raungStatus, selectedVolcano, onSelectVolcano]);

  useEffect(() => {
    const map = mapRef.current;
    const eventLayer = eventLayerRef.current;
    if (!map || !eventLayer) return;

    eventLayer.clearLayers();
    if (
      !selectedVolcano ||
      !Number.isFinite(selectedVolcano.latitude) ||
      !Number.isFinite(selectedVolcano.longitude)
    ) {
      return;
    }

    const { kind, latitude, longitude, name, levelLabel } = selectedVolcano;

    // Untuk kategori gunung api, marker sudah digambar sebagai ikon gunung MAGMA di `drawVolcanoMarkers`.
    if (kind && kind !== "gunung") {
      L.marker([latitude, longitude], {
        zIndexOffset: 700,
        icon: L.divIcon({
          html: hazardEventIconHtml(kind),
          className: "",
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
      })
        .bindPopup(
          `<strong>${escapeHtml(name || "Lokasi Kejadian")}</strong><br/><span>${escapeHtml(levelLabel || "Sumber: MAGMA Indonesia, PVMBG")}</span>`
        )
        .addTo(eventLayer);
    }

    map.flyTo([latitude, longitude], kind === "gunung" ? 10 : 8, { duration: 0.8 });
  }, [
    selectedVolcano?.kind,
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
