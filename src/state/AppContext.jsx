import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  INITIAL_SHELTERS,
  INITIAL_RESIDENTS,
  INITIAL_REPORTS,
  INITIAL_TIMELINE,
} from "../data/initialData.js";
import { buildSitrep } from "../lib/sitrep.js";
import { VILLAGE_CENTER } from "../data/relawan.js";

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

const nowWib = () =>
  `${new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  })} WIB`;
const rand = (n) => Math.floor(Math.random() * n);

export function AppProvider({ children }) {
  const [offline, setOffline] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [hazard, setHazard] = useState("gunung");
  const [mapLayers, setMapLayers] = useState({ krb: true, vona: true, jalur: true });
  const [shelters, setShelters] = useState(INITIAL_SHELTERS);
  const [residents, setResidents] = useState(INITIAL_RESIDENTS);
  const [reports, setReports] = useState(INITIAL_REPORTS);
  const [timeline, setTimeline] = useState(INITIAL_TIMELINE);
  const [sos, setSos] = useState({ status: "idle" });
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  // ---------- util ----------
  const showToast = (message) => {
    setToast({ message, id: Date.now() + Math.random() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  };
  const dismissToast = () => {
    clearTimeout(toastTimer.current);
    setToast(null);
  };
  const pushTimeline = (text, tone = "slate") =>
    setTimeline((t) => [...t, { time: nowWib(), text, tone }]);
  const bumpBalai = (delta) =>
    setShelters((list) =>
      list.map((s, i) =>
        i === 0
          ? { ...s, occupied: Math.max(0, Math.min(s.capacity, s.occupied + delta)) }
          : s
      )
    );

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const isSosAktif = sos.status === "menunggu" || sos.status === "terverifikasi";

  // ---------- status online / luring ----------
  const toggleOffline = () => {
    const next = !offline;
    setOffline(next);
    showToast(
      next
        ? "Mode Luring aktif — data dan laporan disimpan secara lokal"
        : "Terhubung kembali (Online • Siap Luring)"
    );
  };

  // ---------- beranda warga ----------
  const toggleNotification = () => {
    const next = !notifEnabled;
    setNotifEnabled(next);
    if (next) showToast("Notifikasi peringatan dini diaktifkan");
  };
  const toggleMapLayer = (key) =>
    setMapLayers((l) => ({ ...l, [key]: !l[key] }));

  const sendSos = () => {
    if (isSosAktif) return;
    setSos({ status: "menunggu" });
    pushTimeline("SOS keluarga dikirim dari Dusun Krajan RT 02 / RW 01", "red");
    showToast("SOS terkirim, menunggu verifikasi relawan");
  };
  const cancelSos = () => {
    if (!isSosAktif) return;
    setSos({ status: "dibatalkan" });
    pushTimeline("Permintaan SOS dibatalkan oleh keluarga", "slate");
    showToast("Permintaan SOS dibatalkan");
  };
  const verifySos = () => {
    if (sos.status !== "menunggu") return;
    setSos({ status: "terverifikasi" });
    pushTimeline("SOS Dusun Krajan diverifikasi relawan, Armada #2 dikirim", "amber");
    showToast("Permintaan diverifikasi, armada menuju lokasi");
  };
  const markSosPicked = () => {
    if (sos.status !== "terverifikasi") return;
    setSos({ status: "terjemput" });
    bumpBalai(1);
    pushTimeline("Keluarga Dusun Krajan dijemput dan dibawa ke Balai Desa", "green");
    showToast("Keluarga telah dijemput ke Balai Desa");
  };

  const addReport = ({ type, location, coord }) => {
    const pos = parseCoord(coord) ?? randomVillagePos();
    const tempat = location || "Dusun Krajan";
    setReports((list) => [
      { id: Date.now(), type, location: tempat, coord, pos, verified: false },
      ...list,
    ]);
    setOfflineQueueCount((c) => c + 1);
    pushTimeline(`Laporan warga: ${type} di ${tempat}`, "red");
    showToast(`"${type}" disimpan ke antrean luring & menunggu verifikasi relawan`);
  };

  // ---------- dasbor relawan ----------
  const advanceResident = (id) => {
    const r = residents.find((x) => x.id === id);
    if (!r) return;
    const setStatus = (status) =>
      setResidents((list) => list.map((x) => (x.id === id ? { ...x, status } : x)));

    if (r.status === "pending") {
      setStatus("in_progress");
      showToast(`Tim relawan menuju lokasi ${r.name}`);
    } else if (r.status === "in_progress") {
      setStatus("done");
      bumpBalai(1);
      pushTimeline(`${r.name} dievakuasi ke Balai Desa`, "green");
      showToast(`${r.name} ditandai selesai dievakuasi ke Balai Desa`);
    } else {
      setStatus("pending");
      bumpBalai(-1);
      showToast(`Status ${r.name} dikembalikan ke antrean`);
    }
  };

  const addResident = ({ name, address, tags }) => {
    setResidents((list) => [
      ...list,
      {
        id: Date.now(),
        priority: list.length + 1,
        distance: `${250 + rand(680)} m`,
        name,
        address: address || "Dusun Krajan",
        tags: tags?.length ? tags : ["Lansia"],
        status: "pending",
      },
    ]);
    showToast(`Prioritas evakuasi untuk ${name} disimpan`);
  };

  const verifyReport = (id) => {
    const rep = reports.find((r) => r.id === id);
    if (!rep) return;
    setReports((list) => list.map((r) => (r.id === id ? { ...r, verified: true } : r)));
    pushTimeline(`Laporan ${rep.type} di ${rep.location} diverifikasi relawan`, "green");
    showToast(`Laporan "${rep.type}" telah diverifikasi & tampil di peta`);
  };

  const addShelter = ({ name, capacity, status }) => {
    setShelters((list) => [
      ...list,
      {
        id: `shelter-${Date.now()}`,
        name,
        occupied: 0,
        capacity,
        status: status || "Siaga",
        icon: "tent",
        pos: randomVillagePos(),
      },
    ]);
    showToast(`Posko "${name}" (${status || "Siaga"}) berhasil disimpan`);
  };

  // ---------- turunan ----------
  const kpi = useMemo(() => {
    const evacuated = residents.filter((r) => r.status === "done").length;
    const redPending = residents.filter((r) => r.priority === 1 && r.status !== "done").length;
    return {
      rentan: 139 + residents.length,
      merah: 27 + redPending + (isSosAktif ? 1 : 0),
      posko: 820 + evacuated,
      // Armada siaga (mockup menampilkan 6 unit). Konstanta prototipe.
      armada: 6,
    };
  }, [residents, isSosAktif]);

  const sitrep = useMemo(
    () => buildSitrep({ kpi, shelters, timeline, reports }),
    [kpi, shelters, timeline, reports]
  );

  // Salin teks SitRep ke clipboard (format BPBD / WhatsApp).
  const copySitrep = async () => {
    try {
      await navigator.clipboard.writeText(sitrep.text);
      showToast("SitRep disalin, siap ditempel ke WA atau BPBD");
    } catch {
      showToast("Gagal menyalin otomatis. Salin manual dari pratinjau.");
    }
  };

  const value = {
    // state
    offline, notifEnabled, hazard, mapLayers, shelters, residents, reports, timeline,
    sos, isSosAktif, offlineQueueCount, toast, kpi, sitrep,
    // actions
    setHazard, toggleOffline, toggleNotification, toggleMapLayer,
    sendSos, cancelSos, verifySos, markSosPicked,
    addReport, advanceResident, addResident, verifyReport, addShelter,
    showToast, dismissToast, copySitrep,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// Nama lama dipertahankan agar import yang sudah ada tetap berfungsi.
export const AppStateProvider = AppProvider;

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp harus dipakai di dalam AppProvider");
  }
  return context;
}
