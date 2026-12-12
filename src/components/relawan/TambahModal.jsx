import { useState } from "react";
import { useApp } from "../../state/AppContext.jsx";
import Modal from "../layout/Modal.jsx";
import { MapPinIcon } from "../icons/Icons.jsx";

const KATEGORI = ["Lansia", "Disabilitas", "Ibu Hamil"];
const ALAT = ["Kursi Roda", "Tandu"];

const inputClass =
  "w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#f9fafb] text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#16a36c] focus:ring-2 focus:ring-[#16a36c]/15 transition-all";

function Pill({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? "inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-medium border transition-all cursor-pointer bg-[#e3f7ec] border-[#8bd8b2] text-[#0f7d52]"
          : "inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-medium border transition-all cursor-pointer bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
      }
    >
      {active ? (
        <span>✓</span>
      ) : (
        <span className="w-3.5 h-3.5 rounded-full bg-slate-200 inline-block" />
      )}
      <span>{children}</span>
    </button>
  );
}

const ZONES = [
  {
    label: "Dusun Krajan (-8.1612, 114.0184)",
    krb: "Zona KRB II (PVMBG)",
  },
  {
    label: "Dusun Sumberarum (-8.1540, 114.0221)",
    krb: "Zona KRB III (PVMBG)",
  },
  {
    label: "Dusun Rowo (-8.1725, 114.0098)",
    krb: "Zona KRB I (PVMBG)",
  },
];

export default function TambahModal({ onClose }) {
  const { addResident, showToast } = useApp();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [kategori, setKategori] = useState(["Lansia"]);
  const [alat, setAlat] = useState(["Kursi Roda"]);
  const [coordinate, setCoordinate] = useState("");
  const [zona, setZona] = useState("Zona KRB II (PVMBG)");

  const toggleKategori = (value) => {
    setKategori((list) => {
      if (list.includes(value)) {
        return list.length > 1 ? list.filter((item) => item !== value) : list;
      }
      return [...list, value];
    });
  };

  const toggleAlat = (value) => {
    setAlat((list) =>
      list.includes(value)
        ? list.filter((item) => item !== value)
        : [...list, value]
    );
  };

  const pickCoordinate = () => {
    const pick = ZONES[Math.floor(Math.random() * ZONES.length)];
    setCoordinate(pick.label);
    setZona(pick.krb);
    showToast("Titik koordinat & zonasi KRB diperbarui dari peta");
  };

  const submit = (event) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    addResident({
      name: trimmedName,
      address: address.trim(),
      tags: [...kategori, ...alat],
      coordinate,
      krbZone: zona,
    });

    setName("");
    setAddress("");
    setKategori(["Lansia"]);
    setAlat(["Kursi Roda"]);
    setCoordinate("");
    setZona("Zona KRB II (PVMBG)");
    onClose();
  };

  return (
    <Modal title="Tambah Data Kelompok Rentan" width="max-w-[490px]" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="input-nama-kk"
            className="block text-sm font-semibold text-slate-800"
          >
            Nama Kepala Keluarga
          </label>
          <input
            id="input-nama-kk"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Contoh: Ibu Wati / Mbah Darmin"
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="input-alamat-kk"
            className="block text-sm font-semibold text-slate-800"
          >
            Alamat / RT-RW
          </label>
          <input
            id="input-alamat-kk"
            required
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="Contoh: Dusun Krajan RT 02 / RW 01"
            className={inputClass}
          />
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-semibold text-slate-800">
            Kategori Kerentanan
          </span>
          <div className="flex flex-wrap gap-2">
            {KATEGORI.map((value) => (
              <Pill
                key={value}
                active={kategori.includes(value)}
                onClick={() => toggleKategori(value)}
              >
                {value}
              </Pill>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-semibold text-slate-800">
            Kebutuhan Alat Bantu
          </span>
          <div className="flex flex-wrap gap-2">
            {ALAT.map((value) => (
              <Pill
                key={value}
                active={alat.includes(value)}
                onClick={() => toggleAlat(value)}
              >
                {value}
              </Pill>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-semibold text-slate-800">
            Lokasi &amp; Zonasi Bahaya
          </span>
          <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl bg-[#f8fafc] border border-slate-200/90">
            <div className="flex items-start gap-2.5 min-w-0">
              <MapPinIcon size={16} className="text-slate-500 shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-1">
                <div className="text-sm font-medium text-slate-800 truncate">
                  {coordinate
                    ? `Koordinat: ${coordinate}`
                    : "Koordinat Rumah Otomatis (Dusun Krajan)"}
                </div>
                <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#ddf5e7] text-[#0f7d52]">
                  {zona}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={pickCoordinate}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Pilih di Peta
            </button>
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-[#169b65] hover:bg-[#118355] text-white text-sm sm:text-[15px] font-semibold shadow-sm transition-colors cursor-pointer"
        >
          Simpan Prioritas Evakuasi
        </button>
      </form>
    </Modal>
  );
}
