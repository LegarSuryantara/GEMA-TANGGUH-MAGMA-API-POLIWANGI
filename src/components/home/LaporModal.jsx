import { useState } from "react";
import { useApp } from "../../state/AppContext.jsx";
import Modal from "../layout/Modal.jsx";
import {
  AshCloudIcon,
  CameraIcon,
  CrackIcon,
  GasIcon,
  MapPinIcon,
  SlopeIcon,
  WifiOffIcon,
} from "../icons/Icons.jsx";
import {
  ALLOWED_PHOTO_TYPES,
  MAX_PHOTO_BYTES,
  validateReportInput,
} from "../../lib/formSecurity.js";

const HAMBATAN = [
  { label: "Jalan Longsor / Putus", Icon: SlopeIcon },
  { label: "Bau Belerang", Icon: GasIcon },
  { label: "Hujan Abu", Icon: AshCloudIcon },
  { label: "Retakan Tanah", Icon: CrackIcon },
];

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME = ["image/jpeg", "image/png"];

const randomCoordinate = () => {
  const lat = (-8.15 - Math.random() * 0.03).toFixed(4);
  const lng = (114.0 + Math.random() * 0.04).toFixed(4);
  return `${lat}, ${lng}`;
};

export default function LaporModal({ onClose }) {
  const { offline, addReport, showToast } = useApp();
  const [selected, setSelected] = useState("Jalan Longsor / Putus");
  const [locationName, setLocationName] = useState("Dusun Krajan");
  const [gps, setGps] = useState("-8.1612, 114.0184");
  const [photoFile, setPhotoFile] = useState(null);
  const [photoLabel, setPhotoLabel] = useState(
    "Unggah Foto Lapangan JPEG/PNG (Maks. 2 MB)"
  );
  const [fileError, setFileError] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const refreshGps = () => {
    setErrors((prev) => ({ ...prev, coord: undefined }));
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGps(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
          showToast("Koordinat GPS diperbarui dari perangkat");
        },
        () => {
          setGps(randomCoordinate());
          showToast("Koordinat GPS Dusun Krajan diperbarui");
        },
        { timeout: 3000 }
      );
      return;
    }
    setGps(randomCoordinate());
    showToast("Koordinat GPS Dusun Krajan diperbarui");
  };

  const handleFile = (event) => {
    setFileError("");
    const file = event.target.files?.[0];
    if (!file) {
      setPhotoFile(null);
      setPhotoLabel("Unggah Foto Lapangan JPEG/PNG (Maks. 2 MB)");
      return;
    }
    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setPhotoFile(null);
      setFileError("Format foto harus JPEG (.jpg) atau PNG (.png).");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoFile(null);
      setFileError("Ukuran berkas foto melebihi batas maksimal 2 MB.");
      event.target.value = "";
      return;
    }
    setPhotoFile(file);
    setPhotoLabel(`Foto dipilih: ${file.name} (${(file.size / 1024).toFixed(0)} KB)`);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting || fileError) return;

    const check = validateReportInput({
      type: selected,
      location: locationName,
      coord: gps,
      photoFile,
      allowedTypes: HAMBATAN.map((item) => item.label),
    });
    if (!check.ok) {
      setErrors(check.errors);
      showToast(Object.values(check.errors)[0] || "Periksa data laporan Anda");
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const ok = await addReport({
        type: check.payload.type,
        coord: check.payload.coord,
        location: check.payload.location,
        photoFile: check.payload.photoFile,
      });
      if (ok) {
        setPhotoFile(null);
        setPhotoLabel("Unggah Foto Lapangan JPEG/PNG (Maks. 2 MB)");
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Lapor Kondisi Lapangan"
      width="max-w-[465px]"
      onClose={onClose}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="space-y-2.5">
          <span className="block text-sm font-semibold text-slate-800">
            Pilih Jenis Hambatan
          </span>
          <div className="grid grid-cols-2 gap-3">
            {HAMBATAN.map(({ label, Icon }) => {
              const active = selected === label;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setSelected(label)}
                  className={
                    active
                      ? "flex flex-col items-center justify-center gap-2 py-4 px-3 rounded-xl border-2 text-sm font-semibold transition-all cursor-pointer bg-[#fdecec] border-[#ef7b7b] text-[#c83232]"
                      : "flex flex-col items-center justify-center gap-2 py-4 px-3 rounded-xl border text-sm font-medium transition-all cursor-pointer bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }
                >
                  <Icon size={30} className="shrink-0" />
                  <span className="text-center leading-tight">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="lapor-lokasi"
            className="block text-xs font-semibold text-slate-700"
          >
            Lokasi / Dusun / RT-RW
          </label>
          <input
            id="lapor-lokasi"
            required
            minLength={3}
            maxLength={120}
            disabled={submitting}
            aria-invalid={Boolean(errors.location)}
            value={locationName}
            onChange={(e) => {
              setLocationName(e.target.value);
              setErrors((prev) => ({ ...prev, location: undefined }));
            }}
            placeholder="Contoh: Dusun Krajan RT 03 / RW 01"
            className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:border-[#16a36c] disabled:bg-slate-50"
          />
          {errors.location && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {errors.location}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={refreshGps}
          className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#f4f6f8] hover:bg-[#e9edf2] text-sm text-slate-700 transition-colors cursor-pointer text-left disabled:opacity-60"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <MapPinIcon size={16} className="text-slate-600 shrink-0" />
            <span className="font-medium truncate">
              Perbarui Titik Koordinat GPS
            </span>
          </span>
          <span className="text-[11px] font-mono text-slate-500 shrink-0">
            {gps}
          </span>
        </button>
        {errors.coord && (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {errors.coord}
          </p>
        )}

        <label className="flex items-center gap-2.5 w-full px-4 py-3.5 rounded-xl border-2 border-dashed border-slate-300 hover:border-slate-400 bg-white text-sm text-slate-700 cursor-pointer transition-colors">
          <CameraIcon size={16} className="text-slate-500 shrink-0" />
          <span className="truncate">{photoLabel}</span>
          <input
            type="file"
            accept="image/jpeg,image/png"
            disabled={submitting}
            className="hidden"
            onChange={handleFile}
          />
        </label>

        {fileError && (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {fileError}
          </p>
        )}

        <div className="space-y-2">
          <button
            type="submit"
            disabled={submitting}
            className={`w-full py-3 rounded-xl text-white text-sm sm:text-[15px] font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-60 ${
              offline
                ? "bg-[#f97316] hover:bg-[#ea580c]"
                : "bg-[#169b65] hover:bg-[#118355]"
            }`}
          >
            {offline && <WifiOffIcon size={16} />}
            <span>
              {submitting
                ? "Mengirim..."
                : offline
                  ? "Simpan ke Antrean Luring (Dexie)"
                  : "Kirim Laporan Lapangan"}
            </span>
          </button>
          <p className="text-center text-xs text-slate-500">
            Menunggu Verifikasi Relawan • Layer komunitas terpisah dari data resmi PVMBG
          </p>
        </div>
      </form>
    </Modal>
  );
}
