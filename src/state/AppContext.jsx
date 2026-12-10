import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  INITIAL_REPORTS,
  INITIAL_RESIDENTS,
  INITIAL_SHELTERS,
  VILLAGE_CENTER,
} from "../data/relawan.js";

const AppContext = createContext(null);

// Titik acak di sekitar pusat desa (±200 m) untuk data baru.
const randomVillagePos = () => [
  VILLAGE_CENTER[0] + (Math.random() - 0.5) * 0.004,
  VILLAGE_CENTER[1] + (Math.random() - 0.5) * 0.004,
];

// Ubah string "lat, lng" menjadi [lat, lng]; null jika tidak valid.
const parseCoord = (coord) => {
  const [lat, lng] = String(coord)
    .split(",")
    .map((value) => Number(value.trim()));
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null;
};

export function AppStateProvider({ children }) {
  const [offline, setOffline] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [shelters, setShelters] = useState(INITIAL_SHELTERS);
  const [residents, setResidents] = useState(INITIAL_RESIDENTS);
  const [reports, setReports] = useState(INITIAL_REPORTS);
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);
  const [toast, setToast] = useState({ message: "", visible: false });
  const toastTimer = useRef(null);

  const showToast = useCallback((message) => {
    setToast({ message, visible: true });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(
      () => setToast((current) => ({ ...current, visible: false })),
      2800
    );
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const toggleOffline = useCallback(() => {
    const next = !offline;
    setOffline(next);
    showToast(
      next
        ? "Mode Luring aktif — data dan laporan disimpan secara lokal"
        : "Terhubung kembali (Online • Siap Luring)"
    );
  }, [offline, showToast]);

  const toggleNotification = useCallback(() => {
    const next = !notifEnabled;
    setNotifEnabled(next);
    if (next) showToast("Notifikasi peringatan dini diaktifkan");
  }, [notifEnabled, showToast]);

  const advanceResident = (id) => {
    const resident = residents.find((item) => item.id === id);
    if (!resident) return;

    if (resident.status === "pending") {
      setResidents((list) =>
        list.map((item) =>
          item.id === id ? { ...item, status: "in_progress" } : item
        )
      );
      showToast(`Tim relawan menuju lokasi ${resident.name}`);
      return;
    }

    if (resident.status === "in_progress") {
      setResidents((list) =>
        list.map((item) =>
          item.id === id ? { ...item, status: "done" } : item
        )
      );
      setShelters((list) =>
        list.map((shelter, index) =>
          index === 0
            ? {
                ...shelter,
                occupied: Math.min(shelter.capacity, shelter.occupied + 1),
              }
            : shelter
        )
      );
      showToast(`${resident.name} ditandai selesai dievakuasi ke Balai Desa`);
      return;
    }

    setResidents((list) =>
      list.map((item) =>
        item.id === id ? { ...item, status: "pending" } : item
      )
    );
    setShelters((list) =>
      list.map((shelter, index) =>
        index === 0
          ? { ...shelter, occupied: Math.max(0, shelter.occupied - 1) }
          : shelter
      )
    );
    showToast(`Status ${resident.name} dikembalikan ke antrean`);
  };

  const addShelter = ({ name, capacity, status }) => {
    const pos = randomVillagePos();
    setShelters((list) => [
      ...list,
      {
        id: `shelter-${Date.now()}`,
        name,
        occupied: 0,
        capacity,
        status: status || "Siaga",
        icon: "tent",
        pos,
      },
    ]);
    showToast(`Posko "${name}" (${status || "Siaga"}) berhasil disimpan`);
  };

  const addResident = ({ name, address, tags }) => {
    setResidents((list) => [
      ...list,
      {
        id: Date.now(),
        priority: list.length + 1,
        distance: `${260 + Math.floor(Math.random() * 680)} m`,
        name,
        address: address || "Desa Siaga",
        tags: tags.length ? tags : ["Lansia"],
        status: "pending",
      },
    ]);
    showToast(`Prioritas evakuasi untuk ${name} disimpan`);
  };

  const addReport = ({ type, coord, location }) => {
    const pos = parseCoord(coord) ?? randomVillagePos();
    setReports((list) => [
      {
        id: Date.now(),
        type,
        location: location || "Dusun Krajan",
        coord,
        pos,
        verified: false,
      },
      ...list,
    ]);
    setOfflineQueueCount((count) => count + 1);
    showToast(
      `"${type}" disimpan ke antrean luring & menunggu verifikasi relawan`
    );
  };

  const verifyReport = (id) => {
    const report = reports.find((item) => item.id === id);
    if (!report) return;
    setReports((list) =>
      list.map((item) =>
        item.id === id ? { ...item, verified: true } : item
      )
    );
    showToast(
      `Laporan "${report.type}" telah diverifikasi & tampil di peta`
    );
  };

  const value = useMemo(
    () => ({
      offline,
      toggleOffline,
      notifEnabled,
      toggleNotification,
      shelters,
      addShelter,
      residents,
      advanceResident,
      addResident,
      reports,
      addReport,
      verifyReport,
      offlineQueueCount,
      toast,
      showToast,
    }),
    [
      offline,
      toggleOffline,
      notifEnabled,
      toggleNotification,
      shelters,
      residents,
      reports,
      offlineQueueCount,
      toast,
      showToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp harus dipakai di dalam AppStateProvider");
  }
  return context;
}
