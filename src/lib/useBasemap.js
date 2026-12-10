import { useEffect, useRef, useState } from "react";
import { createOsmTileLayer } from "./mapTiles.js";
import { createVillageTileLayer } from "./villageTiles.js";

const MAX_TILE_ERRORS = 3;

/**
 * Memasang basemap OSM saat online dan otomatis kembali ke tile desa
 * sintetis saat Mode Luring aktif atau ketika tile OSM gagal dimuat.
 *
 * Panggil hook ini setelah efek pembuatan map agar `mapRef` sudah terisi.
 */
export function useBasemap(mapRef, offline) {
  const layerRef = useRef(null);
  const [tileFailed, setTileFailed] = useState(false);

  // Kembali mencoba OSM setiap kali koneksi dianggap pulih.
  useEffect(() => {
    if (!offline) setTileFailed(false);
  }, [offline]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const useVillage = offline || tileFailed;
    const layer = useVillage ? createVillageTileLayer() : createOsmTileLayer();
    layerRef.current = layer;
    layer.addTo(map);

    let errors = 0;
    const onTileError = () => {
      errors += 1;
      if (errors >= MAX_TILE_ERRORS) setTileFailed(true);
    };
    if (!useVillage) layer.on("tileerror", onTileError);

    return () => {
      layer.off("tileerror", onTileError);
      if (map.hasLayer(layer)) map.removeLayer(layer);
      if (layerRef.current === layer) layerRef.current = null;
    };
  }, [mapRef, offline, tileFailed]);

  return tileFailed;
}
