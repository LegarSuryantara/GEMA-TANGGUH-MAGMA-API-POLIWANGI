import { useState } from "react";
import { useApp } from "../../context/AppContext.jsx";
import { BelerangIcon, CameraIcon, HujanAbuIcon, LongsorIcon, PinIcon, RetakanIcon, WifiOffIcon } from "../common/Icons.jsx";
import Modal from "./Modal.jsx";

const HAMBATAN = [
  { label: "Jalan Longsor / Putus", Icon: LongsorIcon },
  { label: "Bau Belerang", Icon: BelerangIcon },
  { label: "Hujan Abu", Icon: HujanAbuIcon },
  { label: "Retakan Tanah", Icon: RetakanIcon },
];
const MAX_FOTO = 2 * 1024 * 1024;

function Form({ onClose }) {
  const { addReport, showToast } = useApp();
  const [hambatan, setHambatan] = useState(HAMBATAN[0].label);
  const [coord, setCoord] = useState("-8.1612, 114.0184");
  const [foto, setFoto] = useState("");

  const refreshGps = () => {
    const lat = (-8.15 - Math.random() * 0.03).toFixed(4);
    const lng = (114.0 + Math.random() * 0.04).toFixed(4);
    setCoord(`${lat}, ${lng}`);
    showToast("Koordinat GPS Dusun Krajan diperbarui");
  };

  const onFoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FOTO) {
      showToast("Ukuran foto melebihi 2 MB");
      e.target.value = "";
      return;
    }
    setFoto(file.name);
  };

  const submit = (e) => {
    e.preventDefault();
    addReport({ type: hambatan, location: "Dusun Krajan", coord });
    onClose();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2.5">
        <span className="block text-sm font-semibold text-slate-800">Pilih Jenis Hambatan</span>
        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Jenis hambatan">
          {HAMBATAN.map(({ label, Icon }) => {
            const on = hambatan === label;
            return (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setHambatan(label)}
                className={`flex flex-col items-center justify-center gap-2 py-4 px-3 rounded-xl text-sm transition-all cursor-pointer ${
                  on
                    ? "border-2 font-semibold bg-[#fdecec] border-[#ef7b7b] text-[#c83232]"
                    : "border font-medium bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Icon className={`w-8 h-8 ${on ? "" : "text-slate-500"}`} strokeWidth={1.8} />
                <span className="text-center leading-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={refreshGps}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#f4f6f8] hover:bg-[#e9edf2] text-sm text-slate-700 transition-colors cursor-pointer text-left"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <PinIcon className="w-4 h-4 text-slate-600 shrink-0" />
          <span className="font-medium truncate">Koordinat GPS Otomatis (Dusun Krajan)</span>
        </span>
        <span className="text-[11px] font-mono text-slate-500 shrink-0">{coord}</span>
      </button>

      <label className="flex items-center gap-2.5 w-full px-4 py-3.5 rounded-xl border-2 border-dashed border-slate-300 hover:border-slate-400 bg-white text-sm text-slate-700 cursor-pointer transition-colors">
        <CameraIcon className="w-4 h-4 text-slate-500 shrink-0" />
        <span>{foto ? `Foto dipilih: ${foto}` : "Unggah Foto Lapangan (Maks. 2 MB)"}</span>
        <input type="file" accept="image/*" className="hidden" onChange={onFoto} />
      </label>

      <div className="space-y-2">
        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-[#f97316] hover:bg-[#ea580c] text-white text-sm sm:text-[15px] font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
        >
          <WifiOffIcon className="w-4 h-4" strokeWidth={2.2} />
          <span>Simpan ke Antrean Luring</span>
        </button>
        <p className="text-center text-xs text-slate-500">
          Menunggu Verifikasi Relawan • Layer terpisah dari data resmi PVMBG
        </p>
      </div>
    </form>
  );
}

export default function LaporModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Lapor Kondisi Lapangan" panelClass="max-w-[465px]">
      <Form onClose={onClose} />
    </Modal>
  );
}
