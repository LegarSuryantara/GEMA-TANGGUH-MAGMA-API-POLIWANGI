// Data statis prototipe. Ganti dengan fetch ke backend nanti.
// pos = [lat, lng] untuk basemap OpenStreetMap.

// Pusat Desa Sumberarum (lereng Gunung Raung) untuk titik baru.
export const VILLAGE_CENTER = [-8.1612, 114.0184];

export const INITIAL_SHELTERS = [
  {
    id: "balai",
    name: "Balai Desa",
    occupied: 42,
    capacity: 150,
    status: "Aktif",
    icon: "tent",
    pos: [-8.158, 114.021],
  },
  {
    id: "sdn2",
    name: "SDN 2",
    occupied: 18,
    capacity: 100,
    status: "Siaga",
    icon: "school",
    pos: [-8.164, 114.024],
  },
];

// status: "pending" -> "in_progress" -> "done"
export const INITIAL_RESIDENTS = [
  {
    id: 1,
    priority: 1,
    distance: "320 m",
    name: "Mbah Suyati",
    address: "Dusun Krajan RT 01/02",
    tags: ["Lansia", "Kursi Roda"],
    status: "pending",
  },
  {
    id: 2,
    priority: 2,
    distance: "540 m",
    name: "Ibu Rina",
    address: "Dusun Sumberarum RT 03/01",
    tags: ["Ibu Hamil"],
    status: "in_progress",
  },
  {
    id: 3,
    priority: 3,
    distance: "890 m",
    name: "Pak Karno",
    address: "Dusun Krajan RT 04/02",
    tags: ["Disabilitas"],
    status: "pending",
  },
];

// Laporan lapangan; hanya yang `verified` yang tampil di peta warga.
export const INITIAL_REPORTS = [
  {
    id: 101,
    type: "Retakan Tanah",
    location: "RT 03 / RW 01",
    coord: "-8.1640, 114.0155",
    pos: [-8.164, 114.0155],
    verified: false,
  },
];
