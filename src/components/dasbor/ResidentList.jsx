import EvacueeCard from "../relawan/EvacueeCard.jsx";
import { useApp } from "../../context/AppContext.jsx";

export default function ResidentList() {
  const { residents, advanceResident } = useApp();
  const sorted = [...residents].sort((a, b) => a.priority - b.priority);

  if (sorted.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/90 p-6 text-center space-y-1">
        <p className="text-sm font-semibold text-slate-700">
          Belum ada data warga kelompok rentan
        </p>
        <p className="text-xs text-slate-500">
          Klik tombol <strong>+ Tambah Data</strong> pada Destana Action Board untuk menambahkan data warga rentan secara live.
        </p>
      </div>
    );
  }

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
