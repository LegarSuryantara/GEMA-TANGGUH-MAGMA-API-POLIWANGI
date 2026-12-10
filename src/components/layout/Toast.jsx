import { useApp } from "../../state/AppContext.jsx";

export default function Toast() {
  const { toast } = useApp();

  if (!toast.visible) return null;

  return (
    <div className="toast-enter fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl bg-[#17212f] text-white text-xs sm:text-sm font-medium shadow-lg flex items-center gap-2">
      <span className="w-2 h-2 rounded-full bg-[#22c55e]" />
      <span>{toast.message}</span>
    </div>
  );
}
