import { useState } from "react";
import { useApp } from "../../state/AppContext.jsx";
import { SHELTER_STATUSES, validateShelterInput } from "../../lib/formSecurity.js";

const EMPTY = { name: "", capacity: "", status: "Siaga" };

const inputClass =
  "w-full h-10 px-3.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#16a36c] focus:ring-2 focus:ring-[#16a36c]/15 transition-all disabled:bg-slate-50 disabled:text-slate-400";

export default function ShelterForm({ onSave }) {
  const { showToast } = useApp();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const check = validateShelterInput(form);
    if (!check.ok) {
      setErrors(check.errors);
      showToast(Object.values(check.errors)[0] || "Periksa data posko evakuasi");
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      const saved = await onSave(check.payload);
      if (saved !== false) {
        setForm(EMPTY);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.04)] p-4 sm:p-5 space-y-4">
      <h2 className="text-[17px] font-bold text-[#17212f]">
        Kelola Aset Evakuasi
      </h2>

      <form onSubmit={submit} noValidate className="space-y-3.5">
        <div className="space-y-1.5">
          <label
            htmlFor="aset-nama"
            className="block text-xs font-semibold text-slate-600"
          >
            Nama Posko
          </label>
          <input
            id="aset-nama"
            value={form.name}
            onChange={set("name")}
            maxLength={120}
            disabled={saving}
            aria-invalid={Boolean(errors.name)}
            placeholder="Contoh: Masjid Al-Huda Dusun Krajan"
            className={inputClass}
          />
          {errors.name && (
            <p role="alert" className="text-[11px] font-medium text-rose-600">
              {errors.name}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="aset-kapasitas"
              className="block text-xs font-semibold text-slate-600"
            >
              Kapasitas
            </label>
            <input
              id="aset-kapasitas"
              type="number"
              min="1"
              max="100000"
              step="1"
              value={form.capacity}
              onChange={set("capacity")}
              disabled={saving}
              aria-invalid={Boolean(errors.capacity)}
              placeholder="100"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#16a36c] focus:ring-2 focus:ring-[#16a36c]/15 transition-all disabled:bg-slate-50 disabled:text-slate-400"
            />
            {errors.capacity && (
              <p role="alert" className="text-[11px] font-medium text-rose-600">
                {errors.capacity}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="aset-status"
              className="block text-xs font-semibold text-slate-600"
            >
              Status Posko
            </label>
            <select
              id="aset-status"
              value={form.status}
              onChange={set("status")}
              disabled={saving}
              aria-invalid={Boolean(errors.status)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:border-[#16a36c] focus:ring-2 focus:ring-[#16a36c]/15 transition-all disabled:bg-slate-50 disabled:text-slate-400"
            >
              {SHELTER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
            {errors.status && (
              <p role="alert" className="text-[11px] font-medium text-rose-600">
                {errors.status}
              </p>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 rounded-lg bg-[#169b65] hover:bg-[#118355] disabled:bg-emerald-300 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          {saving ? "Menyimpan..." : "Simpan Titik Kumpul"}
        </button>
      </form>
    </section>
  );
}
