// Penyimpanan luring IndexedDB berbasis Dexie:
// 1. pendingReports: antrean laporan lapangan warga saat offline (dengan clientEventId unik).
// 2. hazardCache: salinan cache terakhir GET /api/magma/hazards (ditandai stale saat luring sesuai Bab 8.4).
import Dexie from "dexie";

export const offlineDb = new Dexie("GemaTangguhOfflineDB");

offlineDb.version(1).stores({
  pendingReports: "++localId, &clientEventId, createdAt",
  hazardCache: "key",
});

export function makeClientEventId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function enqueueOfflineReport(item) {
  const record = {
    clientEventId: item.clientEventId || makeClientEventId(),
    type: item.type,
    location: item.location || "Dusun Krajan",
    description: item.description || "",
    coord: item.coord,
    lat: item.lat ?? null,
    lng: item.lng ?? null,
    photoBlob: item.photoFile || null,
    photoName: item.photoFile?.name || null,
    photoType: item.photoFile?.type || null,
    reportedAt: item.reportedAt || new Date().toISOString(),
    createdAt: Date.now(),
  };
  await offlineDb.pendingReports.put(record);
  return record;
}

export async function listQueuedReports() {
  return offlineDb.pendingReports.orderBy("createdAt").toArray();
}

export async function removeQueuedReport(localId) {
  return offlineDb.pendingReports.delete(localId);
}

export async function countQueuedReports() {
  return offlineDb.pendingReports.count();
}

export async function saveCachedHazards(payload) {
  await offlineDb.hazardCache.put({
    key: "hazards",
    payload,
    savedAt: new Date().toISOString(),
  });
}

export async function loadCachedHazards() {
  return offlineDb.hazardCache.get("hazards");
}
