// Geometri peta Gunung Raung untuk Beranda Warga & Dasbor Relawan.
// Semua koordinat memakai format Leaflet [lat, lng].

export const RAUNG = {
  center: [-8.1258, 114.0422],
  zoom: 12,
  focus: [-8.156, 114.019],
  focusZoom: 14,
};

// Zona KRB digambar dari luar ke dalam (KRB I -> KRB III).
export const KRB_ZONES = [
  {
    radius: 12000,
    color: "#e59a3c",
    fillColor: "#f5b041",
    fillOpacity: 0.22,
    weight: 1.5,
  },
  {
    radius: 7000,
    color: "#dc5344",
    fillColor: "#e75b4c",
    fillOpacity: 0.3,
    weight: 1.5,
  },
  {
    radius: 3000,
    color: "#b91c1c",
    fillColor: "#dc2626",
    fillOpacity: 0.36,
    weight: 1.8,
    popup:
      "<strong>Kawasan Rawan Bencana III (KRB III)</strong><br/>Area paling berisiko di sekitar kawah",
  },
];

// Sebaran abu vulkanik ke arah barat daya (SW).
export const VONA_PLUME = [
  [-8.123, 114.041],
  [-8.138, 114.021],
  [-8.158, 113.995],
  [-8.185, 113.972],
  [-8.208, 113.958],
  [-8.216, 113.982],
  [-8.198, 114.002],
  [-8.17, 114.026],
  [-8.14, 114.04],
];

export const VONA_CORE = [
  [-8.126, 114.039],
  [-8.145, 114.015],
  [-8.172, 113.99],
  [-8.19, 113.98],
  [-8.18, 114.0],
  [-8.15, 114.028],
  [-8.132, 114.041],
];

export const WIND_ARROWS = [
  [-8.145, 114.01],
  [-8.16, 113.995],
  [-8.175, 113.98],
  [-8.19, 113.968],
  [-8.155, 114.002],
  [-8.185, 113.985],
];

export const WIND_LABEL_POS = [-8.205, 113.955];
export const PLUME_LABEL_POS = [-8.175, 113.987];

// Rute evakuasi menuju Balai Desa (titik akhir memakai pos shelter utama).
export const EVACUATION_ROUTE = [
  [-8.146, 114.03],
  [-8.15, 114.027],
  [-8.154, 114.023],
];
