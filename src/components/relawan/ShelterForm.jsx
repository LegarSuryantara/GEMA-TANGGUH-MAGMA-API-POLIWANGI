import { useState } from "react";
import { useApp } from "../../state/AppContext.jsx";

const EMPTY = { name: "", capacity: "", status: "Siaga" };
const STATUS = ["Siaga", "Aktif", "Penuh"];

const inputClass =
  "w-full h-10 px-3.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#16a36c] focus:ring-2 focus:ring-[#16a36c]/15 transition-all";

export default function ShelterForm({ onSave }) {
  const { showToast } = useApp();
  const [form, setForm] = useState(EMPTY);

  const set = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = (event) => {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      showToast("Masukkan Nama Posko terlebih dahulu");
      return;
    }

    onSave({
      name,
      capacity: parseInt(form.capacity, 10) || 100,
      status: form.status,
    });
    setForm(EMPTY);
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.04)] p-4 sm:p-5 space-y-4">
      <h2 className="text-[17px] font-bold text-[#17212f]">
        Kelola Aset Evakuasi
      </h2>

      <form onSubmit={submit} className="space-y-3.5">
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
            placeholder="Contoh: Masjid Al-Huda Dusun Krajan"
            className={inputClass}
          />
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
              value={form.capacity}
              onChange={set("capacity")}
              placeholder="100"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#16a36c] focus:ring-2 focus:ring-[#16a36c]/15 transition-all"
            />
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
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:border-[#16a36c] focus:ring-2 focus:ring-[#16a36c]/15 transition-all"
            >
              {STATUS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-2.5 rounded-lg bg-[#169b65] hover:bg-[#118355] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
        >
          Simpan Titik Kumpul
        </button>
      </form>
    </section>
  );
}
