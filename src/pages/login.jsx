import { useState } from "react";
import AuthForm from "../components/auth/AuthForm.jsx";

const TABS = [
  { id: "masuk", label: "Masuk" },
  { id: "daftar", label: "Daftar" },
];

export default function Login() {
  const [mode, setMode] = useState("masuk");

  return (
    <section className="min-h-[calc(100vh-120px)] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[440px] bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-6 sm:p-7 space-y-5">
        <div className="grid grid-cols-2 bg-[#f2f4f7] p-1 rounded-xl">
          {TABS.map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className={`relative py-2.5 text-sm rounded-lg transition-all cursor-pointer ${
                  active
                    ? "font-semibold bg-white text-[#17212f] shadow-sm"
                    : "font-medium text-slate-500 hover:text-slate-800"
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute left-3 right-3 bottom-0 h-[2.5px] bg-[#16a36c] rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        {/* key: form direset saat berpindah tab */}
        <AuthForm key={mode} mode={mode} />
      </div>
    </section>
  );
}
