import { useMemo, useState } from "react";
import { useApp } from "../../state/AppContext.jsx";
import {
  AID_OPTIONS,
  PRIORITY_SCALES,
  VULNERABILITY_OPTIONS,
  estimateResidentScaleScore,
  validateResidentForm,
} from "../../lib/residentValidation.js";
import Modal from "../layout/Modal.jsx";
import { MapPinIcon, WarningIcon } from "../icons/Icons.jsx";

const inputClass =
  "w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#f9fafb] text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#16a36c] focus:ring-2 focus:ring-[#16a36c]/15 transition-all";

function Pill({ active, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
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

const SAMPLE_POINTS = [
  { scale: 3, coord: "-8.1480, 114.0310", note: "Zona KRB III (dekat kawah)" },
  { scale: 2, coord: "-8.1612, 114.0184", note: "Dusun Krajan (KRB II)" },
  { scale: 1, coord: "-8.1725, 114.0098", note: "Dusun Rowo (KRB I)" },
];

export default function TambahModal({ onClose }) {
  const { addResident, shelters, showToast } = useApp();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [kategori, setKategori] = useState(["Lansia"]);
  const [alat, setAlat] = useState(["Kursi Roda"]);
  const [priorityScale, setPriorityScale] = useState(2);
  const [coordinate, setCoordinate] = useState("-8.1612, 114.0184");
  const [shelterId, setShelterId] = useState(shelters?.[0]?.id ? String(shelters[0].id) : "");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const preview = useMemo(
    () =>
      estimateResidentScaleScore({
        vulnerabilityCategories: kategori,
        aidNeeds: alat,
        priorityScale,
      }),
    [kategori, alat, priorityScale]
  );

  const toggleKategori = (value) => {
    setErrors((e) => ({ ...e, vulnerabilityCategories: undefined }));
    setKategori((list) =>
      list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
    );
  };

  const toggleAlat = (value) => {
    setErrors((e) => ({ ...e, aidNeeds: undefined }));
    if (value === "Tanpa Alat Bantu") {
      setAlat((list) => (list.includes(value) ? [] : ["Tanpa Alat Bantu"]));
      return;
    }
    setAlat((list) => {
      const filtered = list.filter((item) => item !== "Tanpa Alat Bantu");
      return filtered.includes(value)
        ? filtered.filter((item) => item !== value)
        : [...filtered, value];
    });
  };

  const pickCoordinate = () => {
    const preset = SAMPLE_POINTS.find((p) => p.scale === priorityScale) || SAMPLE_POINTS[1];
    setCoordinate(preset.coord);
    setErrors((e) => ({ ...e, coordinate: undefined }));
    showToast(`Koordinat & ${preset.note} dipilih`);
  };

  const submit = async (event) => {
    event.preventDefault();
    const check = validateResidentForm({
      name,
      address,
      vulnerabilityCategories: kategori,
      aidNeeds: alat,
      priorityScale,
      coordinate,
      shelterId,
    });

    if (!check.ok) {
      setErrors(check.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const saved = await addResident(check.payload);
      if (saved) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title="Tambah Data Kelompok Rentan" width="max-w-[520px]" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="input-nama-kk" className="block text-sm font-semibold text-slate-800">
            Nama Kepala Keluarga <span className="text-rose-600">*</span>
          </label>
          <input
            id="input-nama-kk"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setErrors((e) => ({ ...e, name: undefined }));
            }}
            placeholder="Contoh: Ibu Wati / Mbah Darmin"
            className={inputClass}
          />
          {errors.name && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {errors.name}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="input-alamat-kk" className="block text-sm font-semibold text-slate-800">
            Alamat / RT-RW <span className="text-rose-600">*</span>
          </label>
          <input
            id="input-alamat-kk"
            value={address}
            onChange={(event) => {
              setAddress(event.target.value);
              setErrors((e) => ({ ...e, address: undefined }));
            }}
            placeholder="Contoh: Dusun Krajan RT 02 / RW 01"
            className={inputClass}
          />
          {errors.address && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {errors.address}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-800">
              Skala Tingkat Kerentanan / KRB <span className="text-rose-600">*</span>
            </span>
            <span className="text-xs font-bold text-[#0f7d52]">
              Estimasi Skor Dasar: {preview.baseScore}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {PRIORITY_SCALES.map((item) => {
              const active = priorityScale === item.scale;
              return (
                <button
                  key={item.scale}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setPriorityScale(item.scale);
                    setErrors((e) => ({ ...e, priorityScale: undefined }));
                  }}
                  className={`text-left px-3 py-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                    active
                      ? `${item.badgeClass} border-2 font-bold shadow-sm`
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-medium"
                  }`}
                >
                  <div>{item.label}</div>
                  <div className="text-[10.5px] opacity-80 mt-0.5">
                    {item.krbZone} (+{item.weight})
                  </div>
                </button>
              );
            })}
          </div>
          {errors.priorityScale && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {errors.priorityScale}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-semibold text-slate-800">
            Kategori Kerentanan (minimal 1) <span className="text-rose-600">*</span>
          </span>
          <div className="flex flex-wrap gap-2">
            {VULNERABILITY_OPTIONS.map(({ value, label }) => (
              <Pill
                key={value}
                active={kategori.includes(value)}
                onClick={() => toggleKategori(value)}
              >
                {label}
              </Pill>
            ))}
          </div>
          {errors.vulnerabilityCategories && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {errors.vulnerabilityCategories}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-semibold text-slate-800">
            Kebutuhan Alat Bantu (minimal 1) <span className="text-rose-600">*</span>
          </span>
          <div className="flex flex-wrap gap-2">
            {AID_OPTIONS.map(({ value, label }) => (
              <Pill key={value} active={alat.includes(value)} onClick={() => toggleAlat(value)}>
                {label}
              </Pill>
            ))}
          </div>
          {errors.aidNeeds && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {errors.aidNeeds}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="input-coord-kk" className="block text-xs font-semibold text-slate-700">
              Koordinat Rumah (lat, lng)
            </label>
            <div className="flex gap-1.5">
              <input
                id="input-coord-kk"
                value={coordinate}
                onChange={(e) => {
                  setCoordinate(e.target.value);
                  setErrors((err) => ({ ...err, coordinate: undefined }));
                }}
                placeholder="-8.1612, 114.0184"
                className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-[#f9fafb] text-xs font-mono text-slate-800 focus:bg-white focus:outline-none focus:border-[#16a36c]"
              />
              <button
                type="button"
                onClick={pickCoordinate}
                title="Ambil koordinat sesuai skala KRB"
                className="px-2.5 h-10 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer flex items-center gap-1"
              >
                <MapPinIcon size={13} />
                <span>Set</span>
              </button>
            </div>
            {errors.coordinate && (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {errors.coordinate}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="select-shelter-kk" className="block text-xs font-semibold text-slate-700">
              Posko Evakuasi Tujuan
            </label>
            <select
              id="select-shelter-kk"
              value={shelterId}
              onChange={(e) => setShelterId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#f9fafb] text-xs text-slate-800 focus:bg-white focus:outline-none focus:border-[#16a36c]"
            >
              <option value="">Otomatis (Posko Utama)</option>
              {(shelters || []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.occupied}/{s.capacity})
                </option>
              ))}
            </select>
          </div>
        </div>

        {Object.keys(errors).length > 0 && (
          <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
            <WarningIcon size={14} className="shrink-0" />
            <span>Periksa isian bertanda merah sebelum menyimpan data.</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 rounded-xl bg-[#169b65] hover:bg-[#118355] disabled:opacity-60 text-white text-sm sm:text-[15px] font-semibold shadow-sm transition-colors cursor-pointer"
        >
          {submitting ? "Menyimpan ke Server..." : "Simpan Prioritas Evakuasi"}
        </button>
      </form>
    </Modal>
  );
}
