import L from "leaflet";

/**
 * Basemap OpenStreetMap untuk peta Beranda Warga dan Dasbor Relawan.
 * Atribusi wajib tampil sesuai kebijakan penggunaan tile OSM.
 */
export const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

export function createOsmTileLayer() {
  return L.tileLayer(OSM_TILE_URL, {
    maxZoom: 19,
    attribution: OSM_ATTRIBUTION,
    crossOrigin: true,
  });
}
