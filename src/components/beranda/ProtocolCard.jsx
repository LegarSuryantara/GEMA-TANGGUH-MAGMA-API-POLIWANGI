import { useState } from "react";

const STEPS = [
  "Gunakan masker basah / N95 (hujan abu SW)",
  "Amankan dokumen penting & hewan ternak",
  "Kosongkan rumah & matikan aliran listrik",
  "Evakuasi mandiri via jalur selatan (Dusun Krajan)",
];

const INITIAL_CHECKED = [true, true, false, false];

const CONTACTS = [
  {
    label: "Posko Desa",
    value: "0812-3456-7890",
    href: "tel:+6281234567890",
    className:
      "bg-[#e8f8ef] border-[#9ce2be] text-[#0f7d52] hover:bg-[#ddf5e7]",
  },
  {
    label: "BPBD Kab",
    value: "112",
    href: "tel:112",
    className:
      "bg-[#fef3dc] border-[#f3d19c] text-[#9a4d09] hover:bg-[#fdebc4]",
  },
  {
    label: "Ambulans Destana",
    value: "Lewat Posko Desa",
    href: "tel:+6281234567890",
    className:
      "bg-[#fdecec] border-[#f8cbcb] text-[#b93838] hover:bg-[#fbe0e0]",
  },
];

export default function ProtocolCard() {
  const [checked, setChecked] = useState(INITIAL_CHECKED);

  const toggle = (index) =>
    setChecked((list) => list.map((value, i) => (i === index ? !value : value)));

  return (
    <section
      aria-labelledby="protokolTitle"
      className="rounded-2xl bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3.5"
    >
      <div className="space-y-0.5">
        <h2 id="protokolTitle" className="text-[15px] font-bold text-[#17212f]">
          Protokol Tindakan Darurat
        </h2>
        <p className="text-[12px] text-slate-600">
          Checklist kontekstual berdasarkan Level III (Siaga) &amp; VONA Orange
        </p>
      </div>

      <ul className="space-y-1">
        {STEPS.map((step, index) => (
          <li key={step}>
            <label className="flex items-start gap-2.5 px-2 py-2 rounded-lg hover:bg-slate-50 cursor-pointer text-[13px] text-slate-800">
              <input
                type="checkbox"
                checked={checked[index]}
                onChange={() => toggle(index)}
                className="mt-0.5 w-4 h-4 rounded accent-[#169b65]"
              />
              <span>{step}</span>
            </label>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {CONTACTS.map(({ label, value, href, className }) => (
          <a
            key={label}
            href={href}
            className={`flex flex-col gap-0.5 px-3 py-2.5 rounded-xl border transition-colors ${className}`}
          >
            <span className="text-[12px] font-semibold">{label}</span>
            <span className="text-[13px] font-bold">{value}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
