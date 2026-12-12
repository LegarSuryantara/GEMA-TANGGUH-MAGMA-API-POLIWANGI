import { useApp } from "../../state/AppContext.jsx";
import { BellIcon } from "../icons/Icons.jsx";

export default function NotificationBanner() {
  const { notifEnabled, notifZoneLabel, toggleNotification } = useApp();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-3 rounded-xl bg-[#eefbf3] border border-[#9ce2be] transition-all">
      <div className="flex items-center gap-3">
        <span className="text-[#129460] shrink-0">
          <BellIcon size={20} />
        </span>
        <span className="text-sm sm:text-[15px] font-medium text-[#17212f]">
          {notifEnabled
            ? `Peringatan Dini Kedekatan Bahaya Aktif${notifZoneLabel ? ` — ${notifZoneLabel}` : " (Web Push VAPID)"}`
            : "Aktifkan Peringatan Dini Kedekatan Bahaya (Web Push Gratis)"}
        </span>
      </div>

      <button
        type="button"
        onClick={toggleNotification}
        className={
          notifEnabled
            ? "self-start sm:self-auto px-4 py-1.5 rounded-lg bg-white border border-[#169b65] text-[#0f7d52] text-sm font-semibold transition-colors cursor-pointer"
            : "self-start sm:self-auto px-4 py-1.5 rounded-lg bg-[#169b65] hover:bg-[#118355] text-white text-sm font-medium transition-colors shadow-sm cursor-pointer"
        }
      >
        {notifEnabled ? "Notifikasi Aktif ✓" : "Izinkan Notifikasi"}
      </button>
    </div>
  );
}
