import { useCallback, useRef, useState } from "react";
import { useApp } from "../context/AppContext.jsx";
import { HAZARD_DATA } from "../data/hazards.js";
import { USE_MOCK } from "../lib/api.js";
import { buildHazardCardModel } from "../lib/magmaView.js";
import NotificationBanner from "../components/beranda/NotificationBanner.jsx";
import HazardTabs from "../components/beranda/HazardTabs.jsx";
import HazardStatusCard from "../components/beranda/HazardStatusCard.jsx";
import AntiHoaksCard from "../components/beranda/AntiHoaksCard.jsx";
import LocationCard from "../components/beranda/LocationCard.jsx";
import SosCard from "../components/beranda/SosCard.jsx";
import ProtocolCard from "../components/beranda/ProtocolCard.jsx";
import Disclaimer from "../components/beranda/Disclaimer.jsx";
import MapPanel from "../components/beranda/MapPanel.jsx";
import LaporModal from "../components/home/LaporModal.jsx";

export default function BerandaWarga() {
  const {
    user,
    offline,
    hazard,
    setHazard,
    hazardsPayload,
    hazardsLoading,
    hazardsError,
    mapLayers,
    toggleMapLayer,
    showToast,
  } = useApp();
  const [selectedVolcanoCode, setSelectedVolcanoCode] = useState("");
  const [laporOpen, setLaporOpen] = useState(false);
  const mapRef = useRef(null);
  const closeLapor = useCallback(() => setLaporOpen(false), []);

  const focusRoute = () => {
    if (!mapLayers.jalur) toggleMapLayer("jalur");
    mapRef.current?.flyToRoute();
    showToast("Menampilkan rute tercepat ke Balai Desa (Jalur Aman)");
  };

  const hazardKey = hazard === "hoaks" ? "gunung" : hazard;
  const liveHazard = !USE_MOCK
    ? buildHazardCardModel(hazardsPayload, hazardKey, {
        selectedVolcanoCode,
        forceStale: offline,
      })
    : null;

  const handleOpenLapor = () => {
    if (!USE_MOCK && !user) {
      showToast("Silakan masuk terlebih dahulu sebelum mengunggah laporan lapangan");
      window.location.hash = "#/masuk";
      return;
    }
    setLaporOpen(true);
  };

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
      <NotificationBanner />
      <HazardTabs active={hazard} onChange={setHazard} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Map - Full Width */}
        <div className="lg:col-span-12">
          <MapPanel ref={mapRef} onOpenLapor={handleOpenLapor} />
        </div>

        {/* Cards - Sejajar dengan Map */}
        <div className="lg:col-span-12 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {hazard === "hoaks" ? (
            <AntiHoaksCard />
          ) : (
            <HazardStatusCard
              data={liveHazard || HAZARD_DATA[hazardKey]}
              isLiveModel={Boolean(liveHazard)}
              loading={hazardsLoading && !liveHazard}
              errorMessage={!liveHazard ? hazardsError : ""}
              onSelectVolcano={setSelectedVolcanoCode}
            />
          )}

          <ProtocolCard />
          <LocationCard onFocusRoute={focusRoute} />
          <SosCard />
        </div>

        {/* Disclaimer - Full Width */}
        <div className="lg:col-span-12">
          <Disclaimer />
        </div>
      </div>

      {laporOpen && <LaporModal onClose={closeLapor} />}
    </section>
  );
}
