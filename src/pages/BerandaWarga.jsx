import { useState } from "react";
import { HAZARD_DATA } from "../data/hazards.js";
import { useApp } from "../state/AppContext.jsx";
import NotificationBanner from "../components/home/NotificationBanner.jsx";
import HazardTabs from "../components/home/HazardTabs.jsx";
import StatusCard from "../components/home/StatusCard.jsx";
import AntiHoaksCard from "../components/home/AntiHoaksCard.jsx";
import LocationCard from "../components/home/LocationCard.jsx";
import MapPanel from "../components/home/MapPanel.jsx";
import LaporModal from "../components/home/LaporModal.jsx";
import { WarningIcon } from "../components/icons/Icons.jsx";

export default function BerandaWarga() {
  const [activeTab, setActiveTab] = useState("gunung");
  const [hazardKey, setHazardKey] = useState("gunung");
  const [focusSignal, setFocusSignal] = useState(0);
  const [laporOpen, setLaporOpen] = useState(false);
  const { shelters, reports, offlineQueueCount } = useApp();

  // Tab hoaks hanya mengganti kartu status; peta tetap memakai hazard terakhir.
  const selectTab = (key) => {
    setActiveTab(key);
    if (key !== "hoaks") setHazardKey(key);
  };

  const hazard = HAZARD_DATA[hazardKey];

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
      <NotificationBanner />
      <HazardTabs activeId={activeTab} onChange={selectTab} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-4 flex flex-col gap-3.5">
          {activeTab === "hoaks" ? (
            <AntiHoaksCard />
          ) : (
            <StatusCard hazard={hazard} />
          )}

          <LocationCard onFocusRoute={() => setFocusSignal((n) => n + 1)} />

          <div className="rounded-xl bg-[#f4f6f8] border border-slate-200/80 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
            <WarningIcon
              size={16}
              className="text-[#d97706] shrink-0 mt-0.5"
            />
            <span>
              Aplikasi ini merupakan sistem pendukung kesiapsiagaan komunitas
              dan bukan merupakan kanal peringatan resmi PVMBG.
            </span>
          </div>
        </div>

        <div className="lg:col-span-8 flex">
          <MapPanel
            shelters={shelters}
            reports={reports}
            onReport={() => setLaporOpen(true)}
            queueCount={offlineQueueCount}
            focusSignal={focusSignal}
          />
        </div>
      </div>

      {laporOpen && <LaporModal onClose={() => setLaporOpen(false)} />}
    </section>
  );
}
