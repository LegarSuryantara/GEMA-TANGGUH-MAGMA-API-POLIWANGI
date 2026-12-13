import { useApp } from "../../state/AppContext.jsx";
import { UserIcon, WifiOffIcon } from "../icons/Icons.jsx";

const NAV = [
  { id: "warga", label: "Beranda Warga", short: "Beranda", href: "#/" },
  { id: "relawan", label: "Dasbor Relawan", short: "Relawan", href: "#/relawan" },
];

const VIEW_ACTIVE = { beranda: "warga", dasbor: "relawan" };

export default function Header({ view = "beranda", active, onToggleAuth }) {
  const {
    user,
    logoutUser,
    offline,
    toggleOffline,
    sos,
    sosPendingCount,
    offlineQueueCount,
    syncingQueue,
    syncOfflineQueue,
  } = useApp();
  const isAuth = view === "auth" || active === "login";
  const currentTab = active || VIEW_ACTIVE[view];
  const authHref = isAuth ? "#/" : "#/masuk";
  const pendingCount = sosPendingCount ?? (sos?.status === "menunggu" ? 1 : 0);
  const sosBaru = pendingCount > 0;

  // Tombol auth memakai router bila handler tersedia; href tetap ada untuk aksesibilitas.
  const handleAuthClick = (event) => {
    if (!onToggleAuth) return;
    event.preventDefault();
    onToggleAuth();
  };

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="max-w-[1320px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
        <a
          href="#/"
          className="flex items-center gap-2 sm:gap-2.5 text-left group focus:outline-none shrink-0"
        >
          <span className="w-8 h-8 flex items-center justify-center text-[#1e2d3d] group-hover:text-[#129460] transition-colors">
            <svg
              viewBox="0 0 32 32"
              fill="none"
              className="w-7 h-7"
              aria-hidden="true"
            >
              <polygon
                points="16,2 28,9 28,23 16,30 4,23 4,9"
                stroke="currentColor"
                strokeWidth="2"
                fill="#f8fafc"
              />
              <polygon
                points="16,7 23.5,11.5 23.5,20.5 16,25 8.5,20.5 8.5,11.5"
                stroke="currentColor"
                strokeWidth="1.3"
                fill="none"
                opacity="0.6"
              />
              <path d="M10.5 20L15 13.5L17.8 17L19.8 14.8L22 20H10.5Z" fill="#1e2d3d" />
              <circle cx="16" cy="2" r="1.5" fill="currentColor" />
              <circle cx="28" cy="9" r="1.5" fill="currentColor" />
              <circle cx="28" cy="23" r="1.5" fill="currentColor" />
              <circle cx="16" cy="30" r="1.5" fill="currentColor" />
              <circle cx="4" cy="23" r="1.5" fill="currentColor" />
              <circle cx="4" cy="9" r="1.5" fill="currentColor" />
            </svg>
          </span>
          <span className="font-bold tracking-tight text-[15px] sm:text-[17px] md:text-[19px] text-[#17212f] whitespace-nowrap">
            <span className="md:hidden">GEMA</span>
            <span className="hidden md:inline">GEMA-TANGGUH</span>
          </span>
        </a>

        <nav
          className={`flex items-center gap-1 sm:gap-7 h-full ${isAuth ? "invisible" : ""}`}
          aria-label="Navigasi utama"
        >
          {NAV.map((item) => (
            <a
              key={item.id}
              href={item.href}
              aria-current={currentTab === item.id ? "page" : undefined}
              aria-label={
                item.id === "relawan" && sosBaru
                  ? `${item.label} — ${pendingCount} SOS baru`
                  : undefined
              }
              className={`nav-tab h-full px-1.5 sm:px-3 text-[13px] sm:text-sm md:text-[15px] flex items-center whitespace-nowrap transition-colors ${
                currentTab === item.id
                  ? "active"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span className="md:hidden">{item.short}</span>
              <span className="hidden md:inline">{item.label}</span>
              {item.id === "relawan" && sosBaru && (
                <>
                  {/* Di layar sempit cukup titik merah: badge teks membuat header meluber. */}
                  <span
                    className="lg:hidden absolute top-3 right-0 w-2 h-2 rounded-full bg-[#dc2626] ring-2 ring-white"
                    aria-hidden="true"
                  />
                  <span className="hidden lg:inline-block ml-1.5 px-1.5 py-0.5 rounded-full bg-[#dc2626] text-white text-[11px] font-bold">
                    {pendingCount} SOS baru
                  </span>
                </>
              )}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {offlineQueueCount > 0 && (
            <button
              type="button"
              onClick={syncOfflineQueue}
              disabled={offline || syncingQueue || !user}
              title="Antrean laporan luring di IndexedDB (Dexie)"
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold bg-orange-50 border border-orange-200 text-orange-800 hover:bg-orange-100 disabled:opacity-70 cursor-pointer"
            >
              <span>{syncingQueue ? "Menyinkronkan..." : `Antrean Luring: ${offlineQueueCount}`}</span>
            </button>
          )}

          {user ? (
            <div className="hidden sm:inline-flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                <UserIcon size={13} />
                <span className="max-w-[120px] truncate">{user.name}</span>
                <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-white/90 text-emerald-700 border border-emerald-200">
                  {user.role === "relawan"
                    ? user.isVerified
                      ? "Relawan ✓"
                      : "Menunggu"
                    : "Warga"}
                </span>
              </span>
              <button
                type="button"
                onClick={logoutUser}
                className="px-2.5 py-1.5 rounded-full text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200/80 border border-slate-200/80 cursor-pointer"
              >
                Keluar
              </button>
            </div>
          ) : (
            <a
              href={authHref}
              onClick={handleAuthClick}
              title={isAuth ? "Kembali ke Aplikasi" : "Masuk / Daftar"}
              aria-label={isAuth ? "Kembali ke Aplikasi" : "Masuk atau Daftar"}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200/80 transition-colors border border-slate-200/80"
            >
              <UserIcon size={14} />
              <span>{isAuth ? "Kembali ke Aplikasi" : "Masuk / Daftar"}</span>
            </a>
          )}

          <button
            type="button"
            onClick={toggleOffline}
            title="Klik untuk simulasi Online / Mode Luring"
            aria-label={
              offline
                ? "Mode Luring aktif, data tersimpan. Klik untuk kembali online"
                : "Online, siap luring. Klik untuk simulasi mode luring"
            }
            className={`inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-[13px] font-medium whitespace-nowrap transition-all border cursor-pointer ${
              offline
                ? "bg-[#fef4d8] border-[#f4d482] text-[#9a5c0c]"
                : "bg-[#e8f8ef] border-[#b7e9ce] text-[#0f7d52]"
            }`}
          >
            {offline ? (
              <WifiOffIcon size={14} className="text-[#b4690e] shrink-0" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-[#16a36c] shrink-0" />
            )}
            <span className="sm:hidden">{offline ? "Luring" : "Online"}</span>
            <span className="hidden sm:inline">
              {offline ? "Mode Luring • Data Tersimpan" : "Online • Siap Luring"}
            </span>
          </button>
        </div>
      </div>

      <div className="sm:hidden border-t border-slate-100 px-4 py-1.5 flex items-center justify-between bg-slate-50/70 text-xs">
        <span className="text-slate-600 truncate">
          {user ? `${user.name} (${user.role})` : "Sumber: MAGMA Indonesia, PVMBG"}
        </span>
        {user ? (
          <button
            type="button"
            onClick={logoutUser}
            className="font-medium text-rose-600 hover:underline cursor-pointer"
          >
            Keluar
          </button>
        ) : (
          <a
            href={authHref}
            onClick={handleAuthClick}
            className="font-medium text-[#129460] hover:underline"
          >
            {isAuth ? "Kembali ke Aplikasi" : "Masuk / Daftar"}
          </a>
        )}
      </div>
    </header>
  );
}
