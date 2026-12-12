import { useCallback, useState } from "react";
import { useApp } from "../context/AppContext.jsx";
import BoardHeader from "../components/dasbor/BoardHeader.jsx";
import KpiLogistics from "../components/dasbor/KpiLogistics.jsx";
import SosRequestCard from "../components/dasbor/SosRequestCard.jsx";
import ResidentList from "../components/dasbor/ResidentList.jsx";
import UnverifiedReports from "../components/dasbor/UnverifiedReports.jsx";
import TimelineSitrep from "../components/dasbor/TimelineSitrep.jsx";
import RouteStatus from "../components/dasbor/RouteStatus.jsx";
import AssetForm from "../components/dasbor/AssetForm.jsx";
import RelawanMap from "../components/map/RelawanMap.jsx";
import TambahRentanModal from "../components/modals/TambahRentanModal.jsx";

export default function DasborRelawan() {
  const { shelters } = useApp();
  const [tambahOpen, setTambahOpen] = useState(false);
  const closeTambah = useCallback(() => setTambahOpen(false), []);

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-6 py-4 sm:py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        <div className="lg:col-span-8 flex flex-col gap-3.5 sm:gap-4">
          <BoardHeader onAdd={() => setTambahOpen(true)} />
          <KpiLogistics />
          <SosRequestCard />
          <ResidentList />
          <UnverifiedReports />
          <TimelineSitrep />
        </div>

        <div className="lg:col-span-4 flex flex-col gap-4 sm:gap-5">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.03)] p-2 sm:p-2.5">
            <div className="relative w-full h-[280px] sm:h-[340px] rounded-xl overflow-hidden border border-slate-200/70">
              <RelawanMap shelters={shelters} />
            </div>
          </div>
          <RouteStatus />
          <AssetForm />
        </div>
      </div>

      <TambahRentanModal open={tambahOpen} onClose={closeTambah} />
    </section>
  );
}
