import { useState } from "react";
import { useApp } from "../../context/AppContext.jsx";
import { PinIcon } from "../common/Icons.jsx";
import Modal from "./Modal.jsx";

const KATEGORI = ["Lansia", "Disabilitas", "Ibu Hamil"];
const ALAT = ["Kursi Roda", "Tandu"];
const ZONES = [
  { label: "Dusun Krajan (-8.1612, 114.0184)", krb: "Zona KRB II (PVMBG)" },
  { label: "Dusun Sumberarum (-8.1540, 114.0221)", krb: "Zona KRB III (PVMBG)" },
  { label: "Dusun Rowo (-8.1725, 114.0098)", krb: "Zona KRB I (PVMBG)" },
];
const INPUT =
  "w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#f9fafb] text-sm text-slate-800 focus:bg-white focus:outline-none focus:border-[#16a36c] focus:ring-2 focus:ring-[#16a36c]/15 transition-all";

function PillGroup({ options, selected, onToggle, label }) {
  return (
    <div className="space-y-2">
      <span className="block text-sm font-semibold text-slate-800">{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const on = selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(opt)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium border transition-all cursor-pointer ${
                on
                  ? "bg-[#ddf5e7] border-[#96dfb6] text-[#0f7d52]"
                  : "bg-[#f1f3f6] border-transparent text-slate-700 hover:bg-slate-200/70"
              }`}
            >
              {on && <span aria-hidden="true">✓</span>}
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Form({ onClose }) {
  const { addResident, showToast } = useApp();
  const [nama, setNama] = useState("");
  const [alamat, setAlamat] = useState("");
  const [kategori, setKategori] = useState(["Lansia"]);
  const [alat, setAlat] = useState(["Kursi Roda"]);
  const [zone, setZone] = useState({ label: "Otomatis (Dusun Krajan)", krb: "Zona KRB II (PVMBG)" });

  // Kategori minimal satu; alat bantu boleh kosong.
  const toggleKategori = (v) =>
    setKategori((a) => (a.includes(v) ? (a.length > 1 ? a.filter((x) => x !== v) : a) : [...a, v]));
  const toggleAlat = (v) => setAlat((a) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]));

  const pickKoordinat = () => {
    setZone(ZONES[Math.floor(Math.random() * ZONES.length)]);
    showToast("Titik koordinat & zonasi KRB diperbarui dari peta");
  };

  const submit = (e) => {
    e.preventDefault();
    if (!nama.trim()) return;
    addResident({ name: nama.trim(), address: alamat.trim(), tags: [...kategori, ...alat] });
    onClose();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="inputNamaKK" className="block text-sm font-semibold text-slate-800">Nama Kepala Keluarga</label>
        <input id="inputNamaKK" type="text" required value={nama} onChange={(e) => setNama(e.target.value)}
          placeholder="Contoh: Ibu Wati / Mbah Darmin" className={INPUT} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="inputAlamatKK" className="block text-sm font-semibold text-slate-800">Alamat / RT-RW</label>
        <input id="inputAlamatKK" type="text" required value={alamat} onChange={(e) => setAlamat(e.target.value)}
          placeholder="Contoh: Dusun Krajan RT 02 / RW 01" className={INPUT} />
      </div>

      <PillGroup label="Kategori Kerentanan" options={KATEGORI} selected={kategori} onToggle={toggleKategori} />
      <PillGroup label="Kebutuhan Alat Bantu" options={ALAT} selected={alat} onToggle={toggleAlat} />

      <div className="space-y-2">
        <span className="block text-sm font-semibold text-slate-800">Lokasi &amp; Zonasi Bahaya</span>
        <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl bg-[#f8fafc] border border-slate-200/90">
          <div className="flex items-start gap-2.5 min-w-0">
            <PinIcon className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <div className="min-w-0 space-y-1">
              <div className="text-sm font-medium text-slate-800 truncate">{zone.label.startsWith("Otomatis") ? `Koordinat Rumah ${zone.label}` : `Koordinat: ${zone.label}`}</div>
              <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#ddf5e7] text-[#0f7d52]">{zone.krb}</span>
            </div>
          </div>
          <button type="button" onClick={pickKoordinat}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer">
            Pilih di Peta
          </button>
        </div>
      </div>

      <button type="submit" className="w-full py-3 rounded-xl bg-[#169b65] hover:bg-[#118355] text-white text-sm sm:text-[15px] font-semibold shadow-sm transition-colors cursor-pointer">
        Simpan Prioritas Evakuasi
      </button>
    </form>
  );
}

export default function TambahRentanModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Tambah Data Kelompok Rentan" panelClass="max-w-[500px]">
      <Form onClose={onClose} />
    </Modal>
  );
}