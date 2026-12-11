import EvacueeCard from "../relawan/EvacueeCard.jsx";
import { useApp } from "../../context/AppContext.jsx";

export default function ResidentList() {
  const { residents, advanceResident } = useApp();
  const sorted = [...residents].sort((a, b) => a.priority - b.priority);

  return (
    <div className="space-y-3.5">
      {sorted.map((resident) => (
        <EvacueeCard
          key={resident.id}
          resident={resident}
          onAdvance={() => advanceResident(resident.id)}
        />
      ))}
    </div>
  );
}
