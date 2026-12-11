import { useState } from "react";
import { HAZARD_DATA } from "../data/hazards.js";
import { USE_MOCK } from "../lib/api.js";
import { buildHazardCardModel } from "../lib/magmaView.js";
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
  const [selectedVolcanoCode, setSelectedVolcanoCode] = useState("");
  const [focusSignal, setFocusSignal] = useState(0);
  const [laporOpen, setLaporOpen] = useState(false);

  const {
    user,
    offline,
    hazardsPayload,
    hazardsLoading,
    hazardsError,
    shelters,
    reports,
    offlineQueueCount,
    showToast,
  } = useApp();

  const selectTab = (key) => {
    setActiveTab(key);
    if (key !== "hoaks") setHazardKey(key);
  };

  const liveHazard = !USE_MOCK
    ? buildHazardCardModel(hazardsPayload, hazardKey, {
        selectedVolcanoCode,
        forceStale: offline,
      })
    : null;

  const fallbackStatic = HAZARD_DATA[hazardKey];
  const handleOpenReport = () => {
    if (!USE_MOCK && !user) {
      showToast("Silakan masuk terlebih dahulu sebelum mengunggah laporan lapangan");
      window.location.hash = "#/login";
      return;
    }
    setLaporOpen(true);
  };

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
      <NotificationBanner />
      <HazardTabs activeId={activeTab} onChange={selectTab} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-4 flex flex-col gap-3.5">
          {activeTab === "hoaks" ? (
            <AntiHoaksCard />
          ) : (
            <StatusCard
              hazard={liveHazard || fallbackStatic}
              isLiveModel={Boolean(liveHazard)}
              loading={hazardsLoading && !liveHazard}
              errorMessage={!liveHazard ? hazardsError : ""}
              onSelectVolcano={setSelectedVolcanoCode}
            />
          )}

          <LocationCard onFocusRoute={() => setFocusSignal((n) => n + 1)} />

          <div className="rounded-xl bg-[#f4f6f8] border border-slate-200/80 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
            <WarningIcon
              size={16}
              className="text-[#d97706] shrink-0 mt-0.5"
            />
            <span>
              <strong>Sumber informasi kebencanaan: MAGMA Indonesia, PVMBG.</strong>{" "}
              Aplikasi ini merupakan sistem pendukung kesiapsiagaan komunitas dan{" "}
              <strong>bukan merupakan kanal peringatan resmi PVMBG</strong>.
            </span>
          </div>
        </div>

        <div className="lg:col-span-8 flex">
          <MapPanel
            shelters={shelters}
            reports={reports.filter((r) => r.verified)}
            onReport={handleOpenReport}
            queueCount={offlineQueueCount}
            focusSignal={focusSignal}
          />
        </div>
      </div>

      {laporOpen && <LaporModal onClose={() => setLaporOpen(false)} />}
    </section>
  );
}
