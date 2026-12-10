import { useState } from "react";
import { useApp } from "../state/AppContext.jsx";
import ActionBoard from "../components/relawan/ActionBoard.jsx";
import UnverifiedReports from "../components/relawan/UnverifiedReports.jsx";
import ShelterMap from "../components/relawan/ShelterMap.jsx";
import ShelterForm from "../components/relawan/ShelterForm.jsx";
import TambahModal from "../components/relawan/TambahModal.jsx";

export default function DasborRelawan() {
  const {
    shelters,
    residents,
    reports,
    advanceResident,
    addShelter,
    verifyReport,
  } = useApp();
  const [tambahOpen, setTambahOpen] = useState(false);

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-6 py-5 sm:py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 flex flex-col gap-4">
          <ActionBoard
            shelters={shelters}
            residents={residents}
            onAdvance={advanceResident}
            onAdd={() => setTambahOpen(true)}
          />
          <UnverifiedReports reports={reports} onVerify={verifyReport} />
        </div>

        <div className="lg:col-span-4 flex flex-col gap-5">
          <ShelterMap shelters={shelters} />
          <ShelterForm onSave={addShelter} />
        </div>
      </div>

      {tambahOpen && <TambahModal onClose={() => setTambahOpen(false)} />}
    </section>
  );
}
