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
  INITIAL_SHELTERS,
  INITIAL_RESIDENTS,
  INITIAL_REPORTS,
  INITIAL_TIMELINE,
} from "../data/initialData.js";
import { buildSitrep } from "../lib/sitrep.js";
import { parseSosHeadcount } from "../lib/sosUtils.js";
import { VILLAGE_CENTER } from "../data/relawan.js";
import {
  USE_MOCK,
  apiRequest,
  getAuthToken,
  getStoredUser,
  resolveApiUrl,
  setAuthToken,
  setStoredUser,
  urlBase64ToUint8Array,
} from "../lib/api.js";
import {
  countQueuedReports,
  enqueueOfflineReport,
  listQueuedReports,
  loadCachedHazards,
  makeClientEventId,
  removeQueuedReport,
  saveCachedHazards,
} from "../lib/offlineDb.js";

const AppContext = createContext(null);

// Titik acak di sekitar pusat desa (±200 m) untuk data baru mode demo.
const randomVillagePos = () => [
  VILLAGE_CENTER[0] + (Math.random() - 0.5) * 0.004,
  VILLAGE_CENTER[1] + (Math.random() - 0.5) * 0.004,
];

// Ubah string "lat, lng" menjadi [lat, lng]; null jika tidak valid.
const parseCoord = (coord) => {
  const [lat, lng] = String(coord || "")
    .split(",")
    .map((value) => Number(value.trim()));
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null;
};

const SOS_PROFILE_KEY = "gema_sos_profile_v1";
const SOS_TOKEN_KEY = "gema_sos_token_v1";
const EMPTY_SOS_PROFILE = Object.freeze({ name: "", address: "", peopleCount: "", tags: [] });

function loadStoredSosProfile() {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(SOS_PROFILE_KEY) : null;
    if (!raw) return { ...EMPTY_SOS_PROFILE };
    const parsed = JSON.parse(raw);
    return {
      name: String(parsed?.name || ""),
      address: String(parsed?.address || ""),
      peopleCount: String(parsed?.peopleCount || ""),
      tags: Array.isArray(parsed?.tags) ? parsed.tags : [],
    };
  } catch {
    return { ...EMPTY_SOS_PROFILE };
  }
}

function loadStoredSosToken() {
  try {
    return typeof localStorage !== "undefined" ? localStorage.getItem(SOS_TOKEN_KEY) || "" : "";
  } catch {
    return "";
  }
}

function saveStoredSosToken(token) {
  try {
    if (typeof localStorage === "undefined") return;
    if (token) localStorage.setItem(SOS_TOKEN_KEY, token);
    else localStorage.removeItem(SOS_TOKEN_KEY);
  } catch {
    // Abaikan bila storage privat diblokir.
  }
}

const nowWib = () =>
  `${new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  })} WIB`;
const rand = (n) => Math.floor(Math.random() * n);

async function detectBrowserLocation() {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return { lat: VILLAGE_CENTER[0], lng: VILLAGE_CENTER[1] };
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve({ lat: VILLAGE_CENTER[0], lng: VILLAGE_CENTER[1] }),
      { enableHighAccuracy: false, timeout: 4000, maximumAge: 60000 }
    );
  });
}

export function AppProvider({ children }) {
  // ---------- sesi ----------
  const [user, setUser] = useState(() => getStoredUser());
  const [authLoading, setAuthLoading] = useState(() => !USE_MOCK && Boolean(getAuthToken()));

  // ---------- jaringan ----------
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [browserOffline, setBrowserOffline] = useState(
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );
  const offline = simulatedOffline || browserOffline;

  // ---------- beranda warga ----------
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [notifZoneLabel, setNotifZoneLabel] = useState("");
  const [hazard, setHazard] = useState("gunung");
  const [mapLayers, setMapLayers] = useState({ krb: true, vona: true, jalur: true });
  const [hazardsPayload, setHazardsPayload] = useState(null);
  const [hazardsLoading, setHazardsLoading] = useState(!USE_MOCK);
  const [hazardsError, setHazardsError] = useState("");

  // ---------- data desa ----------
  const [shelters, setShelters] = useState(USE_MOCK ? INITIAL_SHELTERS : []);
  const [residents, setResidents] = useState(USE_MOCK ? INITIAL_RESIDENTS : []);
  const [reports, setReports] = useState(USE_MOCK ? INITIAL_REPORTS : []);
  const [timeline, setTimeline] = useState(USE_MOCK ? INITIAL_TIMELINE : []);
  // SOS keluarga 1-klik + detail opsional (tersimpan di MySQL & profil lokal).
  const [sos, setSos] = useState({ status: "idle" });
  const [sosList, setSosList] = useState([]);
  const [sosProfile, setSosProfile] = useState(loadStoredSosProfile);
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [pendingVolunteers, setPendingVolunteers] = useState([]);
  const [logistics, setLogistics] = useState([]);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);
  const [syncingQueue, setSyncingQueue] = useState(false);

  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const activePushEndpoint = useRef(null);

  // ---------- util ----------
  const showToast = useCallback((message) => {
    setToast({ message, id: Date.now() + Math.random() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);
  const dismissToast = useCallback(() => {
    clearTimeout(toastTimer.current);
    setToast(null);
  }, []);
  const pushTimeline = useCallback(
    (text, tone = "slate") => setTimeline((t) => [...t, { time: nowWib(), text, tone }]),
    []
  );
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

  // Pantau status jaringan browser asli.
  useEffect(() => {
    const onOnline = () => setBrowserOffline(false);
    const onOffline = () => setBrowserOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const refreshQueueCount = useCallback(async () => {
    try {
      setOfflineQueueCount(await countQueuedReports());
    } catch {
      // Abaikan bila IndexedDB diblokir mode privat ekstrem.
    }
  }, []);

  useEffect(() => {
    if (!USE_MOCK) refreshQueueCount();
  }, [refreshQueueCount]);

  // Pulihkan sesi akun saat halaman di-refresh via GET /api/auth/me.
  useEffect(() => {
    if (USE_MOCK) {
      setAuthLoading(false);
      return undefined;
    }
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setStoredUser(null);
      setAuthLoading(false);
      return undefined;
    }

    let active = true;
    apiRequest("/api/auth/me", { token })
      .then((data) => {
        if (!active) return;
        if (data?.user) {
          setUser(data.user);
          setStoredUser(data.user);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err?.status === 401) {
          setAuthToken(null);
          setStoredUser(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // ---------- ambil data backend ----------
  // Data publik: hazards (cache MAGMA di backend) dan posko.
  const fetchPublicData = useCallback(async () => {
    if (USE_MOCK) return;
    if (offline) {
      const cached = await loadCachedHazards().catch(() => null);
      if (cached?.payload) {
        setHazardsPayload(cached.payload);
        setHazardsError("");
      }
      setHazardsLoading(false);
      return;
    }

    try {
      const sosToken = loadStoredSosToken();
      const [hazRes, shelRes, logRes, sosMineRes] = await Promise.allSettled([
        apiRequest("/api/magma/hazards"),
        apiRequest("/api/shelters"),
        apiRequest("/api/logistics"),
        sosToken
          ? apiRequest("/api/sos/mine", { headers: { "x-sos-token": sosToken } })
          : Promise.resolve(null),
      ]);

      if (hazRes.status === "fulfilled") {
        setHazardsPayload(hazRes.value);
        setHazardsError("");
        await saveCachedHazards(hazRes.value).catch(() => {});
      } else {
        const cached = await loadCachedHazards().catch(() => null);
        if (cached?.payload) setHazardsPayload(cached.payload);
        setHazardsError(hazRes.reason?.message || "Data MAGMA belum tersedia.");
      }

      if (shelRes.status === "fulfilled" && Array.isArray(shelRes.value?.items)) {
        setShelters(shelRes.value.items);
      }
      if (logRes.status === "fulfilled" && Array.isArray(logRes.value?.items)) {
        setLogistics(logRes.value.items);
      }
      if (sosMineRes.status === "fulfilled" && sosMineRes.value?.sos) {
        setSos(sosMineRes.value.sos);
      } else if (sosMineRes.status === "rejected" && sosMineRes.reason?.status === 404) {
        saveStoredSosToken("");
      }
    } finally {
      setHazardsLoading(false);
    }
  }, [offline]);

  const fetchReports = useCallback(async () => {
    if (USE_MOCK || offline) return;
    const canModerate = user?.role === "relawan" && user?.isVerified;
    const query = canModerate ? "?includeUnverified=1" : "";
    try {
      const data = await apiRequest(`/api/reports${query}`);
      if (Array.isArray(data?.items)) {
        setReports(
          data.items.map((item) => ({
            ...item,
            photoFullUrl: item.photoUrl ? resolveApiUrl(item.photoUrl) : null,
          }))
        );
      }
    } catch {
      // Pertahankan daftar terakhir di memori saat jaringan terganggu.
    }
  }, [offline, user]);

  const fetchRelawanData = useCallback(async () => {
    if (USE_MOCK || offline) return;
    if (!user || user.role !== "relawan" || !user.isVerified) {
      setResidents([]);
      setDashboardSummary(null);
      setPendingVolunteers([]);
      setSosList([]);
      return;
    }

    const [resList, sumRes, pendRes, sosRes] = await Promise.allSettled([
      apiRequest("/api/residents"),
      apiRequest("/api/dasbor/summary"),
      apiRequest("/api/auth/volunteers/pending"),
      apiRequest("/api/sos"),
    ]);

    if (resList.status === "fulfilled" && Array.isArray(resList.value?.items)) {
      setResidents(resList.value.items);
    }
    if (sumRes.status === "fulfilled") setDashboardSummary(sumRes.value);
    if (pendRes.status === "fulfilled" && Array.isArray(pendRes.value?.items)) {
      setPendingVolunteers(pendRes.value.items);
    }
    if (sosRes.status === "fulfilled" && Array.isArray(sosRes.value?.items)) {
      setSosList(sosRes.value.items);
    }
    setLastSyncedAt(new Date().toISOString());
  }, [offline, user]);

  useEffect(() => {
    fetchPublicData();
    if (USE_MOCK || offline) return undefined;
    // Segarkan setiap 60 detik (hanya membaca cache DB backend, tidak memanggil MAGMA langsung).
    const timer = setInterval(fetchPublicData, 60 * 1000);
    return () => clearInterval(timer);
  }, [fetchPublicData, offline]);

  useEffect(() => {
    fetchReports();
    fetchRelawanData();
    if (USE_MOCK || offline || !user || user.role !== "relawan" || !user.isVerified) {
      return undefined;
    }
    // Polling internal dasbor relawan setiap 15 detik agar data warga/posko/laporan selalu live.
    const timer = setInterval(() => {
      fetchReports();
      fetchRelawanData();
      fetchPublicData();
    }, 15 * 1000);
    return () => clearInterval(timer);
  }, [fetchReports, fetchRelawanData, fetchPublicData, offline, user]);

  const refreshDashboard = useCallback(async () => {
    await Promise.all([fetchPublicData(), fetchReports(), fetchRelawanData()]);
    showToast("Data live dasbor relawan diperbarui");
  }, [fetchPublicData, fetchReports, fetchRelawanData, showToast]);

  // Sinkronisasi otomatis antrean laporan luring Dexie saat kembali online & sudah login.
  const syncOfflineQueue = useCallback(async () => {
    if (USE_MOCK || offline || !getAuthToken() || syncingQueue) return;
    const queued = await listQueuedReports().catch(() => []);
    if (!queued.length) return;

    setSyncingQueue(true);
    let synced = 0;
    try {
      const withPhotos = queued.filter((q) => q.photoBlob);
      const textOnly = queued.filter((q) => !q.photoBlob);

      // 1. Item tanpa foto dikirim sekaligus lewat endpoint batch idempoten POST /api/reports/sync.
      if (textOnly.length > 0) {
        await apiRequest("/api/reports/sync", {
          method: "POST",
          body: {
            items: textOnly.map((q) => ({
              clientEventId: q.clientEventId,
              type: q.type,
              location: q.location,
              description: q.description || undefined,
              coord: q.coord,
              lat: q.lat ?? undefined,
              lng: q.lng ?? undefined,
              reportedAt: q.reportedAt,
            })),
          },
        });
        for (const q of textOnly) {
          await removeQueuedReport(q.localId);
          synced += 1;
        }
      }

      // 2. Item dengan foto dikirim multipart dengan clientEventId yang sama (idempoten).
      for (const q of withPhotos) {
        const fd = new FormData();
        fd.set("clientEventId", q.clientEventId);
        fd.set("type", q.type);
        fd.set("location", q.location);
        if (q.description) fd.set("description", q.description);
        if (q.coord) fd.set("coord", q.coord);
        if (q.reportedAt) fd.set("reportedAt", q.reportedAt);
        fd.set(
          "photo",
          q.photoBlob,
          q.photoName || (q.photoType === "image/png" ? "lapangan.png" : "lapangan.jpg")
        );
        await apiRequest("/api/reports", { method: "POST", body: fd, isFormData: true });
        await removeQueuedReport(q.localId);
        synced += 1;
      }

      if (synced > 0) {
        showToast(`${synced} laporan dari antrean luring berhasil disinkronkan`);
        pushTimeline(`${synced} laporan luring tersinkron ke server`, "green");
        await fetchReports();
        await fetchRelawanData();
      }
    } catch (err) {
      showToast(err.message || "Sebagian antrean luring menunggu koneksi stabil");
    } finally {
      setSyncingQueue(false);
      await refreshQueueCount();
    }
  }, [offline, syncingQueue, showToast, pushTimeline, fetchReports, fetchRelawanData, refreshQueueCount]);

  useEffect(() => {
    if (!offline && user) syncOfflineQueue();
  }, [offline, user, syncOfflineQueue]);

  // ---------- autentikasi ----------
  const loginUser = useCallback(
    async ({ email, password, role }) => {
      if (USE_MOCK) {
        const mockUser = { id: 1, name: email.split("@")[0], email, role, isVerified: true };
        setStoredUser(mockUser);
        setUser(mockUser);
        showToast(`Berhasil masuk sebagai ${role}`);
        return mockUser;
      }
      const data = await apiRequest("/api/auth/login", {
        method: "POST",
        body: { email, password, role },
      });
      setAuthToken(data.token);
      setStoredUser(data.user);
      setUser(data.user);
      showToast(
        data.user.role === "relawan" && !data.user.isVerified
          ? "Masuk berhasil — akun relawan Anda menunggu verifikasi relawan desa"
          : `Berhasil masuk sebagai ${data.user.name}`
      );
      return data.user;
    },
    [showToast]
  );

  const registerUser = useCallback(
    async ({ name, email, password, role, phone, region }) => {
      if (USE_MOCK) {
        const mockUser = { id: Date.now(), name, email, role, isVerified: role === "warga" };
        setStoredUser(mockUser);
        setUser(mockUser);
        showToast("Akun berhasil dibuat");
        return mockUser;
      }
      const data = await apiRequest("/api/auth/register", {
        method: "POST",
        body: { name, email, password, role, phone, region },
      });
      setAuthToken(data.token);
      setStoredUser(data.user);
      setUser(data.user);
      showToast(
        data.user.role === "relawan" && !data.user.isVerified
          ? "Akun relawan dibuat — menunggu verifikasi relawan/admin desa"
          : "Akun berhasil dibuat dan langsung masuk"
      );
      return data.user;
    },
    [showToast]
  );

  const logoutUser = useCallback(() => {
    setAuthToken(null);
    setStoredUser(null);
    setUser(null);
    setResidents(USE_MOCK ? INITIAL_RESIDENTS : []);
    setDashboardSummary(null);
    setPendingVolunteers([]);
    setNotifEnabled(false);
    setNotifZoneLabel("");
    showToast("Anda telah keluar dari sesi");
  }, [showToast]);

  // ---------- status online / luring ----------
  const toggleOffline = () => {
    const next = !simulatedOffline;
    setSimulatedOffline(next);
    showToast(
      next
        ? "Mode Luring aktif — laporan baru disimpan di antrean lokal"
        : "Kembali Online — menyinkronkan data & antrean luring"
    );
  };

  // ---------- beranda warga ----------
  const toggleMapLayer = (key) => setMapLayers((l) => ({ ...l, [key]: !l[key] }));

  // Web Push (VAPID) berbasis lokasi.
  const toggleNotification = async () => {
    if (USE_MOCK) {
      const next = !notifEnabled;
      setNotifEnabled(next);
      if (next) showToast("Notifikasi peringatan dini diaktifkan (simulasi)");
      return;
    }

    if (!user || !getAuthToken()) {
      showToast("Silakan masuk terlebih dahulu untuk mengaktifkan notifikasi bahaya");
      window.location.hash = "#/masuk";
      return;
    }

    if (notifEnabled) {
      try {
        if (activePushEndpoint.current) {
          await apiRequest("/api/notifications/subscribe", {
            method: "DELETE",
            body: { endpoint: activePushEndpoint.current },
          });
        }
      } catch {
        // Tetap matikan status UI lokal.
      }
      setNotifEnabled(false);
      setNotifZoneLabel("");
      showToast("Notifikasi peringatan dini dimatikan");
      return;
    }

    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      showToast("Browser ini belum mendukung Web Push Service Worker");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        showToast("Izin notifikasi ditolak di pengaturan browser");
        return;
      }

      const { publicKey } = await apiRequest("/api/notifications/public-key");
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const subJson = subscription.toJSON();
      const location = await detectBrowserLocation();
      const result = await apiRequest("/api/notifications/subscribe", {
        method: "POST",
        body: { endpoint: subJson.endpoint, keys: subJson.keys, location },
      });

      activePushEndpoint.current = subJson.endpoint;
      const zoneParts = [];
      if (result?.zones?.volcano?.name) zoneParts.push(`Zona KRB ${result.zones.volcano.name}`);
      if (result?.zones?.tsunami) zoneParts.push("Zona Rawan Tsunami");
      setNotifZoneLabel(zoneParts.join(" • "));
      setNotifEnabled(true);
      showToast(result?.message || "Notifikasi kedekatan bahaya aktif");
    } catch (err) {
      showToast(err.message || "Gagal mengaktifkan notifikasi Web Push");
    }
  };

  // SOS keluarga 1-klik instan + detail opsional (pra-bencana / pasca-kirim).
  const saveSosProfile = (nextProfile) => {
    const clean = {
      name: String(nextProfile?.name || "").trim(),
      address: String(nextProfile?.address || "").trim(),
      peopleCount: String(nextProfile?.peopleCount || "").trim(),
      tags: Array.isArray(nextProfile?.tags) ? nextProfile.tags : [],
    };
    setSosProfile(clean);
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(SOS_PROFILE_KEY, JSON.stringify(clean));
      }
    } catch {
      // Abaikan jika storage diblokir.
    }
    showToast("Profil keluarga pra-bencana tersimpan untuk SOS 1-klik");
    return clean;
  };

  const sendSos = async (override = {}) => {
    if (isSosAktif) return false;
    const coords = await detectBrowserLocation();
    const payload = {
      lat: coords.lat,
      lng: coords.lng,
      name: (override.name ?? sosProfile.name ?? user?.name ?? "").trim() || undefined,
      address: (override.address ?? sosProfile.address ?? "").trim() || undefined,
      peopleCount: (override.peopleCount ?? sosProfile.peopleCount ?? "").trim() || undefined,
      tags: Array.isArray(override.tags) ? override.tags : sosProfile.tags || [],
    };

    if (USE_MOCK || offline) {
      const localItem = {
        id: Date.now(),
        name: payload.name || user?.name || "Warga Darurat",
        address: payload.address || "",
        lat: payload.lat,
        lng: payload.lng,
        tags: payload.tags,
        peopleCount: payload.peopleCount || "",
        status: "menunggu",
      };
      setSos(localItem);
      pushTimeline(
        `SOS darurat dikirim dari ${localItem.address || `${localItem.lat.toFixed(4)}, ${localItem.lng.toFixed(4)}`}`,
        "red"
      );
      showToast(
        offline
          ? "Sinyal darurat dicatat lokal (jaringan luring)"
          : "SOS terkirim 1-klik, menunggu verifikasi relawan"
      );
      return true;
    }

    try {
      const data = await apiRequest("/api/sos", { method: "POST", body: payload });
      const created = data.sos;
      if (created?.clientToken) saveStoredSosToken(created.clientToken);
      setSos(created);
      pushTimeline(
        `SOS darurat dikirim (${created.address || `${Number(created.lat).toFixed(4)}, ${Number(created.lng).toFixed(4)}`})`,
        "red"
      );
      showToast(data.message || "SOS terkirim ke Relawan Desa");
      if (user?.role === "relawan" && user?.isVerified) fetchRelawanData();
      return true;
    } catch (err) {
      showToast(err.message || "Gagal mengirim sinyal SOS");
      return false;
    }
  };

  const updateSosDetails = async ({ name, address, peopleCount, tags }) => {
    if (!isSosAktif) return false;
    if (USE_MOCK || offline || !sos?.clientToken) {
      setSos((prev) => ({
        ...prev,
        ...(name !== undefined ? { name: name.trim() || prev.name } : {}),
        ...(address !== undefined ? { address: address.trim() } : {}),
        ...(peopleCount !== undefined ? { peopleCount: peopleCount.trim() } : {}),
        ...(tags !== undefined ? { tags } : {}),
      }));
      showToast("Detail kondisi SOS diperbarui");
      return true;
    }

    try {
      const data = await apiRequest("/api/sos/mine", {
        method: "PATCH",
        body: {
          clientToken: sos.clientToken,
          action: "update",
          name,
          address,
          peopleCount,
          tags,
        },
      });
      setSos(data.sos);
      showToast("Detail kondisi dikirim ke Relawan Desa");
      if (user?.role === "relawan" && user?.isVerified) fetchRelawanData();
      return true;
    } catch (err) {
      showToast(err.message || "Gagal memperbarui detail SOS");
      return false;
    }
  };

  const cancelSos = async () => {
    if (!isSosAktif) return;
    if (USE_MOCK || offline || !sos?.clientToken) {
      setSos((prev) => ({ ...prev, status: "dibatalkan" }));
      pushTimeline("Permintaan SOS dibatalkan oleh keluarga", "slate");
      showToast("Permintaan SOS dibatalkan");
      return;
    }
    try {
      const data = await apiRequest("/api/sos/mine", {
        method: "PATCH",
        body: { clientToken: sos.clientToken, action: "cancel" },
      });
      setSos(data.sos);
      saveStoredSosToken("");
      pushTimeline("Permintaan SOS dibatalkan oleh keluarga", "slate");
      showToast("Permintaan SOS dibatalkan");
      if (user?.role === "relawan" && user?.isVerified) fetchRelawanData();
    } catch (err) {
      showToast(err.message || "Gagal membatalkan SOS");
    }
  };

  const resetSos = () => {
    saveStoredSosToken("");
    setSos({ status: "idle" });
  };

  const transitionSosStatus = async (sosId, nextStatus) => {
    const targetId = sosId || sos?.id;
    if (USE_MOCK || !targetId) {
      setSos((prev) => ({ ...prev, status: nextStatus }));
      if (nextStatus === "terjemput" && USE_MOCK) bumpBalai(1);
      pushTimeline(
        nextStatus === "terverifikasi"
          ? "SOS keluarga diverifikasi relawan, armada dikirim"
          : "Keluarga SOS telah dijemput ke posko",
        nextStatus === "terverifikasi" ? "amber" : "green"
      );
      showToast(
        nextStatus === "terverifikasi"
          ? "Permintaan diverifikasi, armada menuju lokasi"
          : "Keluarga telah dijemput ke posko aman"
      );
      return;
    }

    try {
      const data = await apiRequest(`/api/sos/${targetId}/status`, {
        method: "PATCH",
        body: { status: nextStatus },
      });
      setSosList((list) => list.map((item) => (item.id === targetId ? data.sos : item)));
      if (sos?.id === targetId) setSos((prev) => ({ ...prev, status: data.sos.status }));
      pushTimeline(
        nextStatus === "terverifikasi"
          ? `SOS #${targetId} (${data.sos.name}) diverifikasi, armada menuju lokasi`
          : `SOS #${targetId} (${data.sos.name}) selesai dijemput`,
        nextStatus === "terverifikasi" ? "amber" : "green"
      );
      showToast(data.message);
      await fetchRelawanData();
    } catch (err) {
      showToast(err.message || "Gagal memperbarui status SOS");
    }
  };

  const verifySos = (sosId) => transitionSosStatus(sosId, "terverifikasi");
  const markSosPicked = (sosId) => transitionSosStatus(sosId, "terjemput");

  // Laporan lapangan: online → API; luring / jaringan putus → antrean Dexie.
  const addReport = async ({ type, coord, location, description, photoFile }) => {
    const clientEventId = makeClientEventId();
    const pos = parseCoord(coord) ?? randomVillagePos();
    const tempat = location || "Dusun Krajan";

    if (USE_MOCK) {
      setReports((list) => [
        { id: Date.now(), type, location: tempat, coord, pos, verified: false },
        ...list,
      ]);
      setOfflineQueueCount((c) => c + 1);
      pushTimeline(`Laporan warga: ${type} di ${tempat}`, "red");
      showToast(`"${type}" disimpan ke antrean luring & menunggu verifikasi relawan`);
      return true;
    }

    if (!user || !getAuthToken()) {
      showToast("Silakan masuk terlebih dahulu untuk mengirim laporan lapangan");
      window.location.hash = "#/masuk";
      return false;
    }

    const queueLocally = async (reasonToast) => {
      await enqueueOfflineReport({
        clientEventId,
        type,
        location: tempat,
        description: description || "",
        coord,
        lat: pos[0],
        lng: pos[1],
        photoFile: photoFile || null,
        reportedAt: new Date().toISOString(),
      });
      await refreshQueueCount();
      pushTimeline(`Laporan warga (antrean luring): ${type} di ${tempat}`, "red");
      showToast(
        reasonToast || `"${type}" disimpan ke antrean luring & akan otomatis terkirim saat online`
      );
      return true;
    };

    if (offline) return queueLocally();

    try {
      let res;
      if (photoFile) {
        const fd = new FormData();
        fd.set("clientEventId", clientEventId);
        fd.set("type", type);
        fd.set("location", tempat);
        if (description) fd.set("description", description);
        fd.set("coord", coord);
        fd.set("photo", photoFile);
        res = await apiRequest("/api/reports", { method: "POST", body: fd, isFormData: true });
      } else {
        res = await apiRequest("/api/reports", {
          method: "POST",
          body: { clientEventId, type, location: tempat, description: description || undefined, coord },
        });
      }
      pushTimeline(`Laporan warga: ${type} di ${tempat}`, "red");
      showToast(res.message || "Laporan terkirim & menunggu verifikasi relawan");
      await Promise.all([fetchReports(), fetchRelawanData()]);
      return true;
    } catch (err) {
      // Hanya antrekan ke Dexie bila gagal jaringan (bukan error validasi 400/401/403).
      if (!err.status || err.status >= 500) {
        return queueLocally("Koneksi terputus — laporan disimpan ke antrean luring");
      }
      showToast(err.message || "Laporan ditolak oleh validasi server");
      return false;
    }
  };

  // ---------- dasbor relawan ----------
  const advanceResident = async (id) => {
    const r = residents.find((x) => x.id === id);
    if (!r) return;

    if (USE_MOCK) {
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
      return;
    }

    try {
      const data = await apiRequest(`/api/residents/${id}/status`, { method: "PATCH", body: {} });
      if (r.status === "in_progress") pushTimeline(`${r.name} dievakuasi ke Balai Desa`, "green");
      await Promise.all([fetchRelawanData(), fetchPublicData()]);
      showToast(data.message || "Status evakuasi warga diperbarui");
    } catch (err) {
      showToast(err.message || "Gagal memperbarui status evakuasi");
    }
  };

  const addResident = async ({
    name,
    address,
    vulnerabilityCategories,
    aidNeeds,
    priorityScale,
    tags,
    coordinate,
    lat,
    lng,
    krbZone,
    shelterId,
  }) => {
    if (USE_MOCK) {
      setResidents((list) => [
        ...list,
        {
          id: Date.now(),
          priority: list.length + 1,
          distance: `${250 + rand(680)} m`,
          name,
          address: address || "Dusun Krajan",
          tags: tags?.length ? tags : ["Lansia"],
          krbZone: krbZone || "Zona KRB II (PVMBG)",
          status: "pending",
        },
      ]);
      showToast(`Prioritas evakuasi untuk ${name} disimpan`);
      return true;
    }

    try {
      const data = await apiRequest("/api/residents", {
        method: "POST",
        body: {
          name,
          address: address || "Dusun Krajan",
          vulnerabilityCategories,
          aidNeeds,
          priorityScale,
          tags: tags?.length ? tags : ["Lansia"],
          coordinate: coordinate || "",
          lat,
          lng,
          krbZone: krbZone || "Zona KRB II (PVMBG)",
          shelterId: shelterId ?? null,
        },
      });
      pushTimeline(`Warga rentan ditambahkan: ${name} (${krbZone || "KRB II"})`, "amber");
      await fetchRelawanData();
      showToast(data.message || `Prioritas evakuasi untuk ${name} disimpan`);
      return true;
    } catch (err) {
      showToast(err.message || "Gagal menambah data warga rentan");
      return false;
    }
  };

  const verifyReport = async (id) => {
    const rep = reports.find((r) => r.id === id);
    if (!rep) return;

    if (USE_MOCK) {
      setReports((list) => list.map((r) => (r.id === id ? { ...r, verified: true } : r)));
      pushTimeline(`Laporan ${rep.type} di ${rep.location} diverifikasi relawan`, "green");
      showToast(`Laporan "${rep.type}" telah diverifikasi & tampil di peta`);
      return;
    }

    try {
      const res = await apiRequest(`/api/reports/${id}/verify`, { method: "PATCH" });
      pushTimeline(`Laporan ${rep.type} di ${rep.location} diverifikasi relawan`, "green");
      await Promise.all([fetchReports(), fetchRelawanData()]);
      showToast(res.message || "Laporan lapangan telah diverifikasi & tampil di peta");
    } catch (err) {
      showToast(err.message || "Gagal memverifikasi laporan");
    }
  };

  const addShelter = async ({ name, capacity, status }) => {
    if (USE_MOCK) {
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
      return true;
    }

    try {
      const data = await apiRequest("/api/shelters", {
        method: "POST",
        body: { name, capacity, status: status || "Siaga" },
      });
      if (data?.shelter) setShelters((list) => [...list, data.shelter]);
      await fetchRelawanData();
      showToast(data.message || `Posko "${name}" berhasil disimpan`);
      return true;
    } catch (err) {
      showToast(err.message || "Gagal menyimpan posko evakuasi");
      return false;
    }
  };

  const approveVolunteer = async (volunteerId) => {
    try {
      const res = await apiRequest(`/api/auth/volunteers/${volunteerId}/verify`, { method: "PATCH" });
      await fetchRelawanData();
      showToast(res.message || "Akun relawan berhasil diverifikasi");
    } catch (err) {
      showToast(err.message || "Gagal memverifikasi akun relawan");
    }
  };

  const saveLogisticsItem = async ({ id, name, available, target, unit, tone, isFleet }) => {
    if (USE_MOCK) {
      setLogistics((list) => {
        if (id) {
          return list.map((item) =>
            item.id === id ? { ...item, name, available, target, unit, tone, isFleet } : item
          );
        }
        return [
          ...list,
          { id: Date.now(), name, available, target, unit, tone, isFleet: Boolean(isFleet) },
        ];
      });
      showToast(id ? `Stok "${name}" diperbarui` : `Logistik "${name}" ditambahkan`);
      return true;
    }

    try {
      const payload = {
        name,
        available: Number(available),
        target: Number(target),
        unit,
        tone,
        isFleet: Boolean(isFleet),
      };
      const data = id
        ? await apiRequest(`/api/logistics/${id}`, { method: "PATCH", body: payload })
        : await apiRequest("/api/logistics", { method: "POST", body: payload });
      pushTimeline(
        id
          ? `Logistik diperbarui: ${name} (${available}/${target} ${unit})`
          : `Logistik ditambahkan: ${name} (${available}/${target} ${unit})`,
        "green"
      );
      await Promise.all([fetchPublicData(), fetchRelawanData()]);
      showToast(data.message || `Data logistik "${name}" tersimpan`);
      return true;
    } catch (err) {
      showToast(err.message || "Gagal menyimpan data logistik");
      return false;
    }
  };

  // ---------- turunan ----------
  const { sosActivePeople, sosPendingCount } = useMemo(() => {
    const isActive = (s) => s?.status === "menunggu" || s?.status === "terverifikasi";
    if (!USE_MOCK && user?.role === "relawan" && user?.isVerified) {
      const activeItems = sosList.filter(isActive);
      return {
        sosActivePeople: activeItems.reduce(
          (sum, item) => sum + parseSosHeadcount(item.peopleCount),
          0
        ),
        sosPendingCount: sosList.filter((s) => s.status === "menunggu").length,
      };
    }
    return {
      sosActivePeople: isSosAktif ? parseSosHeadcount(sos?.peopleCount) : 0,
      sosPendingCount: sos?.status === "menunggu" ? 1 : 0,
    };
  }, [user, sosList, sos, isSosAktif]);

  const kpi = useMemo(() => {
    const redPending = residents.filter(
      (r) =>
        r.status !== "done" &&
        (r.priority === 1 || Number(r.priorityScore) >= 75 || /KRB\s*III/i.test(r.krbZone || ""))
    ).length;
    const totalCapacity = shelters.reduce((sum, s) => sum + (Number(s.capacity) || 0), 0);
    const fleetSum = logistics
      .filter((item) => item.isFleet)
      .reduce((sum, item) => sum + (Number(item.available) || 0), 0);
    const armadaCount = logistics.some((item) => item.isFleet) ? fleetSum : 6;
    if (!USE_MOCK) {
      // Mode API: angka dari database desa (GET /api/dasbor/summary + warga rentan + SOS aktif + logistik).
      const baseResidents = dashboardSummary?.totalResidents ?? residents.length;
      return {
        rentan: baseResidents + sosActivePeople,
        merah: redPending + sosActivePeople,
        posko:
          dashboardSummary?.totalShelterOccupied ??
          shelters.reduce((sum, s) => sum + (Number(s.occupied) || 0), 0),
        poskoCapacity: dashboardSummary?.totalShelterCapacity ?? totalCapacity,
        armada: armadaCount,
      };
    }
    const evacuated = residents.filter((r) => r.status === "done").length;
    return {
      rentan: 139 + residents.length + sosActivePeople,
      merah: 27 + redPending + sosActivePeople,
      posko: 820 + evacuated,
      poskoCapacity: totalCapacity || 1000,
      armada: armadaCount,
    };
  }, [residents, shelters, logistics, dashboardSummary, sosActivePeople]);

  const { volcanoes, raungStatus, latestEruption } = useMemo(() => {
    const gun = hazardsPayload?.categories?.find((c) => c.id === "gunung");
    const items = Array.isArray(gun?.items) ? gun.items : [];
    const raung =
      items.find((v) => v.code === "RAU" || /raung/i.test(v.name)) ||
      items[0] ||
      null;
    return {
      volcanoes: items,
      raungStatus: raung,
      latestEruption: gun?.latestEruption || null,
    };
  }, [hazardsPayload]);

  const sitrep = useMemo(
    () => buildSitrep({ kpi, shelters, timeline, reports, raungStatus, latestEruption }),
    [kpi, shelters, timeline, reports, raungStatus, latestEruption]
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
    user, authLoading, offline, notifEnabled, notifZoneLabel, hazard, mapLayers,
    hazardsPayload, hazardsLoading, hazardsError, volcanoes, raungStatus, latestEruption,
    shelters, residents, reports, timeline, sos, sosList, sosProfile, sosPendingCount, isSosAktif,
    dashboardSummary, pendingVolunteers, logistics, lastSyncedAt, offlineQueueCount, syncingQueue,
    toast, kpi, sitrep,
    // actions
    loginUser, registerUser, logoutUser,
    setHazard, toggleOffline, toggleNotification, toggleMapLayer,
    refreshHazards: fetchPublicData, refreshDashboard, syncOfflineQueue,
    saveSosProfile, sendSos, updateSosDetails, cancelSos, resetSos, verifySos, markSosPicked,
    addReport, advanceResident, addResident, verifyReport, addShelter, approveVolunteer, saveLogisticsItem,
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
