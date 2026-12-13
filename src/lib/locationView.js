// Pemodelan kartu Kerentanan Lokasi Desa agar dinamis mengikuti gunung terpilih di peta.
import { VILLAGE_CENTER } from "../data/relawan.js";

function haversineKm([lat1, lng1], [lat2, lng2]) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

const LEVEL_TEXT_CLASS = {
  1: "text-[#0f7d52]",
  2: "text-[#92400e]",
  3: "text-[#b45309]",
  4: "text-[#b91c1c]",
};

export function buildLocationCardModel({
  activeVolcano = null,
  raungStatus = null,
  notifZoneLabel = "",
  hazardsLoading = false,
  shelters = [],
  villageCenter = VILLAGE_CENTER,
} = {}) {
  const volcano = activeVolcano || raungStatus || null;
  const volcanoName = volcano?.name || "Raung";
  const hasCoords =
    Number.isFinite(Number(volcano?.latitude)) &&
    Number.isFinite(Number(volcano?.longitude));

  const distanceLabel = hasCoords
    ? `${haversineKm(villageCenter, [
        Number(volcano.latitude),
        Number(volcano.longitude),
      ])
        .toFixed(1)
        .replace(".", ",")} km dari Kawah ${volcanoName}`
    : hazardsLoading
      ? "Menghitung jarak dari data MAGMA..."
      : "Koordinat gunung menunggu koneksi API";

  const regionText = [volcano?.regency, volcano?.province].filter(Boolean).join(", ");
  const isDefaultRaung = !volcano || volcano.code === "RAU" || /raung/i.test(volcanoName);
  const zoneSuffix =
    isDefaultRaung && notifZoneLabel
      ? ` • ${notifZoneLabel}`
      : regionText
        ? ` • ${regionText}`
        : "";

  const statusText = volcano?.levelLabel
    ? `${volcano.levelLabel}${zoneSuffix}`
    : notifZoneLabel || "Menunggu sinkronisasi MAGMA Indonesia, PVMBG";

  const statusClass = LEVEL_TEXT_CLASS[Number(volcano?.level)] || "text-[#0f7d52]";

  const primaryShelter = shelters?.[0]?.name || "Posko Utama Desa";
  const recommendationText =
    volcano?.report?.recommendation ||
    (volcano?.levelSince
      ? `Status resmi G. ${volcanoName} tercatat sejak ${volcano.levelSince}. Siapkan rute ke ${primaryShelter} dan ikuti arahan resmi PVMBG.`
      : "Hubungkan ke backend API untuk memperoleh jarak dan rekomendasi resmi dari MAGMA Indonesia, PVMBG.");

  return {
    volcanoName,
    distanceLabel,
    statusText,
    statusClass,
    recommendationText,
  };
}
