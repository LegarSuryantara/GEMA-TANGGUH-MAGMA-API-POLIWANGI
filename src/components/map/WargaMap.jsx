import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import L from "leaflet";
import { useApp } from "../../context/AppContext.jsx";
import { RAUNG } from "../../lib/raungScene.js";
import { useBasemap } from "../../lib/useBasemap.js";
import { renderWargaLayers } from "./mapLayers.js";

// Peta Beranda Warga. Basemap OSM (online) dipasang oleh `useBasemap`.
const WargaMap = forwardRef(function WargaMap(
  {
    layers,
    shelters,
    reports,
    hazardKind = "gunung",
    selectedVolcano = null,
    selectedEventId = null,
    onSelectVolcano,
    onSelectEvent,
  },
  ref
) {
  const { offline, hazardsPayload, volcanoes, raungStatus, latestEruption } = useApp();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const groupRef = useRef(null);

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

  const activeCategoryItems =
    hazardsPayload?.categories?.find((c) => c.id === hazardKind)?.items || [];

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    renderWargaLayers(group, {
      hazardKind,
      layers,
      shelters,
      reports,
      volcanoes,
      hazardItems: activeCategoryItems,
      raungStatus,
      selectedVolcano,
      selectedEventId,
      latestEruption,
      onSelectVolcano,
      onSelectEvent,
    });
  }, [
    hazardKind,
    layers,
    shelters,
    reports,
    volcanoes,
    activeCategoryItems,
    raungStatus,
    selectedVolcano,
    selectedEventId,
    latestEruption,
    onSelectVolcano,
    onSelectEvent,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedVolcano) return;
    if (!Number.isFinite(selectedVolcano.latitude) || !Number.isFinite(selectedVolcano.longitude)) {
      return;
    }

    const zoomTarget = selectedVolcano.kind === "gunung" ? 10 : 7;
    map.flyTo([selectedVolcano.latitude, selectedVolcano.longitude], zoomTarget, {
      duration: 0.8,
    });
  }, [
    selectedVolcano?.kind,
    selectedVolcano?.code,
    selectedVolcano?.latitude,
    selectedVolcano?.longitude,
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
