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
import {
  USE_MOCK,
  apiRequest,
  getAuthToken,
  resolveApiUrl,
  setAuthToken,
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

const randomVillagePos = () => [
  VILLAGE_CENTER[0] + (Math.random() - 0.5) * 0.004,
  VILLAGE_CENTER[1] + (Math.random() - 0.5) * 0.004,
];

const parseCoord = (coord) => {
  const [lat, lng] = String(coord || "")
    .split(",")
    .map((value) => Number(value.trim()));
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null;
};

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

export function AppStateProvider({ children }) {
  const [user, setUser] = useState(null);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [browserOffline, setBrowserOffline] = useState(
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );
  const offline = simulatedOffline || browserOffline;

  const [notifEnabled, setNotifEnabled] = useState(false);
  const [notifZoneLabel, setNotifZoneLabel] = useState("");
  const [hazardsPayload, setHazardsPayload] = useState(null);
  const [hazardsLoading, setHazardsLoading] = useState(!USE_MOCK);
  const [hazardsError, setHazardsError] = useState("");

  const [shelters, setShelters] = useState(USE_MOCK ? INITIAL_SHELTERS : []);
  const [residents, setResidents] = useState(USE_MOCK ? INITIAL_RESIDENTS : []);
  const [reports, setReports] = useState(USE_MOCK ? INITIAL_REPORTS : []);
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [pendingVolunteers, setPendingVolunteers] = useState([]);
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);
  const [syncingQueue, setSyncingQueue] = useState(false);

  const [toast, setToast] = useState({ message: "", visible: false });
  const toastTimer = useRef(null);
  const activePushEndpoint = useRef(null);

  const showToast = useCallback((message) => {
    setToast({ message, visible: true });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(
      () => setToast((current) => ({ ...current, visible: false })),
      3200
    );
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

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
      const cnt = await countQueuedReports();
      setOfflineQueueCount(cnt);
    } catch {
      // Abaikan bila IndexedDB diblokir mode privat ekstrem.
    }
  }, []);

  useEffect(() => {
    refreshQueueCount();
  }, [refreshQueueCount]);

  // Ambil data publik (hazards, shelters, verified reports).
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
      const [hazRes, shelRes] = await Promise.allSettled([
        apiRequest("/api/magma/hazards"),
        apiRequest("/api/shelters"),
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
      return;
    }

    const [resList, sumRes, pendRes] = await Promise.allSettled([
      apiRequest("/api/residents"),
      apiRequest("/api/dasbor/summary"),
      apiRequest("/api/auth/volunteers/pending"),
    ]);

    if (resList.status === "fulfilled" && Array.isArray(resList.value?.items)) {
      setResidents(resList.value.items);
    }
    if (sumRes.status === "fulfilled") {
      setDashboardSummary(sumRes.value);
    }
    if (pendRes.status === "fulfilled" && Array.isArray(pendRes.value?.items)) {
      setPendingVolunteers(pendRes.value.items);
    }
  }, [offline, user]);

  useEffect(() => {
    fetchPublicData();
    if (USE_MOCK || offline) return undefined;
    // Refresh cache dari backend setiap 60 detik (hanya membaca cache DB, tidak memanggil MAGMA langsung).
    const timer = setInterval(fetchPublicData, 60 * 1000);
    return () => clearInterval(timer);
  }, [fetchPublicData, offline]);

  useEffect(() => {
    fetchReports();
    fetchRelawanData();
  }, [fetchReports, fetchRelawanData]);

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
        await fetchReports();
        await fetchRelawanData();
      }
    } catch (err) {
      showToast(err.message || "Sebagian antrean luring menunggu koneksi stabil");
    } finally {
      setSyncingQueue(false);
      await refreshQueueCount();
    }
  }, [offline, syncingQueue, showToast, fetchReports, fetchRelawanData, refreshQueueCount]);

  useEffect(() => {
    if (!offline && user) {
      syncOfflineQueue();
    }
  }, [offline, user, syncOfflineQueue]);

  // --- Autentikasi ---
  const loginUser = useCallback(
    async ({ email, password, role }) => {
      if (USE_MOCK) {
        const mockUser = { id: 1, name: email.split("@")[0], email, role, isVerified: true };
        setUser(mockUser);
        showToast(`Berhasil masuk sebagai ${role}`);
        return mockUser;
      }
      const data = await apiRequest("/api/auth/login", {
        method: "POST",
        body: { email, password, role },
      });
      setAuthToken(data.token);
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
        setUser(mockUser);
        showToast("Akun berhasil dibuat");
        return mockUser;
      }
      const data = await apiRequest("/api/auth/register", {
        method: "POST",
        body: { name, email, password, role, phone, region },
      });
      setAuthToken(data.token);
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
    setUser(null);
    setResidents([]);
    setDashboardSummary(null);
    setPendingVolunteers([]);
    setNotifEnabled(false);
    setNotifZoneLabel("");
    showToast("Anda telah keluar dari sesi");
  }, [showToast]);

  const toggleOffline = useCallback(() => {
    setSimulatedOffline((prev) => {
      const next = !prev;
      showToast(
        next
          ? "Simulasi Mode Luring aktif — laporan baru akan masuk antrean Dexie"
          : "Kembali Online — menyinkronkan data & antrean luring"
      );
      return next;
    });
  }, [showToast]);

  // --- Web Push (VAPID) ---
  const toggleNotification = useCallback(async () => {
    if (USE_MOCK) {
      const next = !notifEnabled;
      setNotifEnabled(next);
      if (next) showToast("Notifikasi peringatan dini diaktifkan (simulasi)");
      return;
    }

    if (!user || !getAuthToken()) {
      showToast("Silakan masuk terlebih dahulu untuk mengaktifkan notifikasi bahaya");
      window.location.hash = "#/login";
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
        body: {
          endpoint: subJson.endpoint,
          keys: subJson.keys,
          location,
        },
      });

      activePushEndpoint.current = subJson.endpoint;
      const zoneParts = [];
      if (result?.zones?.volcano?.name) {
        zoneParts.push(`Zona KRB ${result.zones.volcano.name}`);
      }
      if (result?.zones?.tsunami) {
        zoneParts.push("Zona Rawan Tsunami");
      }
      setNotifZoneLabel(zoneParts.join(" • "));
      setNotifEnabled(true);
      showToast(result?.message || "Notifikasi kedekatan bahaya aktif");
    } catch (err) {
      showToast(err.message || "Gagal mengaktifkan notifikasi Web Push");
    }
  }, [notifEnabled, user, showToast]);

  // --- Operasi Destana & Laporan ---
  const advanceResident = async (id) => {
    if (USE_MOCK) {
      const resident = residents.find((item) => item.id === id);
      if (!resident) return;
      const next =
        resident.status === "pending"
          ? "in_progress"
          : resident.status === "in_progress"
            ? "done"
            : "pending";
      setResidents((list) => list.map((r) => (r.id === id ? { ...r, status: next } : r)));
      return;
    }

    try {
      const data = await apiRequest(`/api/residents/${id}/status`, {
        method: "PATCH",
        body: {},
      });
      await Promise.all([fetchRelawanData(), fetchPublicData()]);
      showToast(data.message || "Status evakuasi warga diperbarui");
    } catch (err) {
      showToast(err.message || "Gagal memperbarui status evakuasi");
    }
  };

  const addShelter = async ({ name, capacity, status }) => {
    if (USE_MOCK) {
      const pos = randomVillagePos();
      setShelters((list) => [
        ...list,
        { id: `shelter-${Date.now()}`, name, occupied: 0, capacity, status: status || "Siaga", icon: "tent", pos },
      ]);
      showToast(`Posko "${name}" berhasil disimpan`);
      return;
    }

    try {
      const data = await apiRequest("/api/shelters", {
        method: "POST",
        body: { name, capacity, status: status || "Siaga" },
      });
      if (data?.shelter) {
        setShelters((list) => [...list, data.shelter]);
      }
      await fetchRelawanData();
      showToast(data.message || `Posko "${name}" berhasil disimpan`);
    } catch (err) {
      showToast(err.message || "Gagal menyimpan posko evakuasi");
    }
  };

  const addResident = async ({ name, address, tags, coordinate, krbZone }) => {
    if (USE_MOCK) {
      setResidents((list) => [
        ...list,
        {
          id: Date.now(),
          priority: list.length + 1,
          distance: "400 m",
          name,
          address: address || "Dusun Krajan",
          tags: tags.length ? tags : ["Lansia"],
          status: "pending",
        },
      ]);
      showToast(`Prioritas evakuasi untuk ${name} disimpan`);
      return;
    }

    try {
      const data = await apiRequest("/api/residents", {
        method: "POST",
        body: {
          name,
          address: address || "Dusun Krajan",
          tags: tags?.length ? tags : ["Lansia"],
          coordinate: coordinate || "",
          krbZone: krbZone || "Zona KRB II (PVMBG)",
        },
      });
      await fetchRelawanData();
      showToast(data.message || `Prioritas evakuasi untuk ${name} disimpan`);
    } catch (err) {
      showToast(err.message || "Gagal menambah data warga rentan");
    }
  };

  const addReport = async ({ type, coord, location, description, photoFile }) => {
    const clientEventId = makeClientEventId();
    const pos = parseCoord(coord) ?? randomVillagePos();

    if (USE_MOCK) {
      setReports((list) => [
        { id: Date.now(), type, location: location || "Dusun Krajan", coord, pos, verified: false },
        ...list,
      ]);
      showToast(`"${type}" disimpan & menunggu verifikasi relawan`);
      return true;
    }

    if (!user || !getAuthToken()) {
      showToast("Silakan masuk terlebih dahulu untuk mengirim laporan lapangan");
      window.location.hash = "#/login";
      return false;
    }

    const queueLocally = async (reasonToast) => {
      await enqueueOfflineReport({
        clientEventId,
        type,
        location: location || "Dusun Krajan",
        description: description || "",
        coord,
        lat: pos[0],
        lng: pos[1],
        photoFile: photoFile || null,
        reportedAt: new Date().toISOString(),
      });
      await refreshQueueCount();
      showToast(
        reasonToast ||
          `"${type}" disimpan ke antrean luring Dexie & akan otomatis terkirim saat online`
      );
      return true;
    };

    if (offline) {
      return queueLocally();
    }

    try {
      if (photoFile) {
        const fd = new FormData();
        fd.set("clientEventId", clientEventId);
        fd.set("type", type);
        fd.set("location", location || "Dusun Krajan");
        if (description) fd.set("description", description);
        fd.set("coord", coord);
        fd.set("photo", photoFile);
        const res = await apiRequest("/api/reports", {
          method: "POST",
          body: fd,
          isFormData: true,
        });
        showToast(res.message || "Laporan foto terkirim & menunggu verifikasi relawan");
      } else {
        const res = await apiRequest("/api/reports", {
          method: "POST",
          body: {
            clientEventId,
            type,
            location: location || "Dusun Krajan",
            description: description || undefined,
            coord,
          },
        });
        showToast(res.message || "Laporan terkirim & menunggu verifikasi relawan");
      }
      await Promise.all([fetchReports(), fetchRelawanData()]);
      return true;
    } catch (err) {
      // Hanya antrekan ke Dexie bila gagal jaringan (bukan error validasi 400/401/403).
      if (!err.status || err.status >= 500) {
        return queueLocally("Koneksi terputus — laporan disimpan ke antrean luring Dexie");
      }
      showToast(err.message || "Laporan ditolak oleh validasi server");
      return false;
    }
  };

  const verifyReport = async (id) => {
    if (USE_MOCK) {
      setReports((list) => list.map((r) => (r.id === id ? { ...r, verified: true } : r)));
      showToast("Laporan telah diverifikasi");
      return;
    }

    try {
      const res = await apiRequest(`/api/reports/${id}/verify`, { method: "PATCH" });
      await Promise.all([fetchReports(), fetchRelawanData()]);
      showToast(res.message || "Laporan lapangan telah diverifikasi & tampil di peta");
    } catch (err) {
      showToast(err.message || "Gagal memverifikasi laporan");
    }
  };

  const approveVolunteer = async (volunteerId) => {
    try {
      const res = await apiRequest(`/api/auth/volunteers/${volunteerId}/verify`, {
        method: "PATCH",
      });
      await fetchRelawanData();
      showToast(res.message || "Akun relawan berhasil diverifikasi");
    } catch (err) {
      showToast(err.message || "Gagal memverifikasi akun relawan");
    }
  };

  const value = useMemo(
    () => ({
      user,
      loginUser,
      registerUser,
      logoutUser,
      offline,
      toggleOffline,
      notifEnabled,
      notifZoneLabel,
      toggleNotification,
      hazardsPayload,
      hazardsLoading,
      hazardsError,
      refreshHazards: fetchPublicData,
      shelters,
      addShelter,
      residents,
      advanceResident,
      addResident,
      dashboardSummary,
      pendingVolunteers,
      approveVolunteer,
      reports,
      addReport,
      verifyReport,
      offlineQueueCount,
      syncingQueue,
      syncOfflineQueue,
      toast,
      showToast,
    }),
    [
      user,
      loginUser,
      registerUser,
      logoutUser,
      offline,
      toggleOffline,
      notifEnabled,
      notifZoneLabel,
      toggleNotification,
      hazardsPayload,
      hazardsLoading,
      hazardsError,
      fetchPublicData,
      shelters,
      residents,
      dashboardSummary,
      pendingVolunteers,
      reports,
      offlineQueueCount,
      syncingQueue,
      syncOfflineQueue,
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
