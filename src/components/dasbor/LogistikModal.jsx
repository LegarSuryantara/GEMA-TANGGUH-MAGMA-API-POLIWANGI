import { useState } from "react";
import { useApp } from "../../state/AppContext.jsx";
import Modal from "../layout/Modal.jsx";
import { WarningIcon } from "../icons/Icons.jsx";
import { validateLogisticsInput } from "../../lib/formSecurity.js";

const inputClass =
  "w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#f9fafb] text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#16a36c] focus:ring-2 focus:ring-[#16a36c]/15 transition-all";

const TONES = [
  { value: "amber", label: "Oranye (Perlu Tambah)", dot: "bg-[#ea7915]" },
  { value: "sky", label: "Biru (Siap)", dot: "bg-[#0284c7]" },
  { value: "green", label: "Hijau (Aman)", dot: "bg-[#169b65]" },
  { value: "red", label: "Merah (Kritis)", dot: "bg-[#dc2626]" },
];

export default function LogistikModal({ initialItem = null, onClose }) {
  const { saveLogisticsItem } = useApp();
  const isEdit = Boolean(initialItem?.id);

  const [name, setName] = useState(initialItem?.name || "");
  const [available, setAvailable] = useState(
    initialItem?.available !== undefined ? String(initialItem.available) : "0"
  );
  const [target, setTarget] = useState(
    initialItem?.target !== undefined ? String(initialItem.target) : "100"
  );
  const [unit, setUnit] = useState(initialItem?.unit || "unit");
  const [tone, setTone] = useState(initialItem?.tone || "green");
  const [isFleet, setIsFleet] = useState(Boolean(initialItem?.isFleet));
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const availNum = Number(available);
  const targetNum = Number(target);
  const previewPct =
    Number.isFinite(availNum) && Number.isFinite(targetNum) && targetNum > 0
      ? Math.min(100, Math.max(0, Math.round((availNum / targetNum) * 100)))
      : 0;

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const check = validateLogisticsInput({
      name,
      available,
      target,
      unit,
      tone,
    });

    if (!check.ok) {
      setErrors(check.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const ok = await saveLogisticsItem({
        id: initialItem?.id,
        name: check.payload.name,
        available: check.payload.available,
        target: check.payload.target,
        unit: check.payload.unit,
        tone: check.payload.tone,
        isFleet,
      });
      if (ok) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={isEdit ? "Edit Data Logistik Posko" : "Tambah Data Logistik Posko"}
      width="max-w-[480px]"
      onClose={onClose}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="logistik-name" className="block text-sm font-semibold text-slate-800">
            Nama Barang / Logistik <span className="text-rose-600">*</span>
          </label>
          <input
            id="logistik-name"
            value={name}
            maxLength={120}
            disabled={submitting}
            aria-invalid={Boolean(errors.name)}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((err) => ({ ...err, name: undefined }));
            }}
            placeholder="Contoh: Masker Debu & N95 / Obat P3K"
            className={inputClass}
          />
          {errors.name && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {errors.name}
            </p>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="space-y-1.5">
            <label htmlFor="logistik-avail" className="block text-xs font-semibold text-slate-700">
              Stok Tersedia <span className="text-rose-600">*</span>
            </label>
            <input
              id="logistik-avail"
              type="number"
              min="0"
              max="10000000"
              step="1"
              disabled={submitting}
              aria-invalid={Boolean(errors.available)}
              value={available}
              onChange={(e) => {
                setAvailable(e.target.value);
                setErrors((err) => ({ ...err, available: undefined }));
              }}
              className={inputClass}
            />
            {errors.available && (
              <p role="alert" className="text-[11px] font-medium text-rose-600">
                {errors.available}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="logistik-target" className="block text-xs font-semibold text-slate-700">
              Target Kuota <span className="text-rose-600">*</span>
            </label>
            <input
              id="logistik-target"
              type="number"
              min="1"
              max="10000000"
              step="1"
              disabled={submitting}
              aria-invalid={Boolean(errors.target)}
              value={target}
              onChange={(e) => {
                setTarget(e.target.value);
                setErrors((err) => ({ ...err, target: undefined }));
              }}
              className={inputClass}
            />
            {errors.target && (
              <p role="alert" className="text-[11px] font-medium text-rose-600">
                {errors.target}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="logistik-unit" className="block text-xs font-semibold text-slate-700">
              Satuan <span className="text-rose-600">*</span>
            </label>
            <input
              id="logistik-unit"
              value={unit}
              maxLength={30}
              disabled={submitting}
              aria-invalid={Boolean(errors.unit)}
              onChange={(e) => {
                setUnit(e.target.value);
                setErrors((err) => ({ ...err, unit: undefined }));
              }}
              placeholder="pcs / L / unit"
              className={inputClass}
            />
            {errors.unit && (
              <p role="alert" className="text-[11px] font-medium text-rose-600">
                {errors.unit}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">Warna Indikator</span>
            <span className="font-bold text-[#0f7d52]">Ketercapaian: {previewPct}%</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {TONES.map((t) => {
              const active = tone === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setTone(t.value)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-all ${
                    active
                      ? "bg-[#e8f8ef] border-[#169b65] font-semibold text-[#0f7d52]"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${t.dot}`} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={isFleet}
            onChange={(e) => setIsFleet(e.target.checked)}
            className="w-4 h-4 rounded accent-[#169b65]"
          />
          <span>Catat sebagai unit Armada Siaga (otomatis memperbarui angka KPI Armada)</span>
        </label>

        {Object.keys(errors).length > 0 && (
          <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
            <WarningIcon size={14} className="shrink-0" />
            <span>Periksa kembali input logistik yang bertanda merah.</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 rounded-xl bg-[#169b65] hover:bg-[#118355] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
        >
          {submitting
            ? "Menyimpan..."
            : isEdit
              ? "Simpan Perubahan Logistik"
              : "Tambah Logistik ke Monitor"}
        </button>
      </form>
    </Modal>
  );
}
