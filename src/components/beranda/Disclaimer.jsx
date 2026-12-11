import { WarningIcon } from "../icons/Icons.jsx";

export default function Disclaimer() {
  return (
    <div className="rounded-xl bg-[#f4f6f8] border border-slate-200/80 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
      <WarningIcon size={16} className="text-[#d97706] shrink-0 mt-0.5" />
      <span>
        Aplikasi ini merupakan sistem pendukung kesiapsiagaan komunitas dan
        bukan merupakan kanal peringatan resmi PVMBG.
      </span>
    </div>
  );
}
