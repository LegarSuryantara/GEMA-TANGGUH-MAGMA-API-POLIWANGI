import { CheckIcon } from "../icons/Icons.jsx";

export default function RoleOption({ title, Icon, selected, onSelect }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={
        selected
          ? "relative flex flex-col items-center justify-center gap-2 py-4 px-3 rounded-xl border-2 border-[#169b65] bg-[#eefbf3] text-[#0d7a4f] transition-all cursor-pointer"
          : "relative flex flex-col items-center justify-center gap-2 py-4 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-slate-300 transition-all cursor-pointer"
      }
    >
      {selected && (
        <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-[#169b65] text-white flex items-center justify-center">
          <CheckIcon size={12} />
        </span>
      )}
      <Icon size={24} className={selected ? "text-[#129460]" : "text-slate-500"} />
      <span
        className={`text-xs sm:text-[13px] text-center ${
          selected ? "font-semibold" : "font-medium"
        }`}
      >
        {title}
      </span>
    </button>
  );
}
