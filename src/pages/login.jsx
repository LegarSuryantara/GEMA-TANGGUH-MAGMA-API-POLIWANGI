import { useState } from "react";
import { useApp } from "../context/AppContext.jsx";
import { navigate } from "../lib/router.js";
import { CheckIcon, UsersIcon } from "../components/common/Icons.jsx";

const INPUT =
  "w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#f9fafb] text-sm text-slate-800 focus:bg-white focus:outline-none focus:border-[#16a36c] focus:ring-2 focus:ring-[#16a36c]/15 transition-all";

const ROLES = [
  { id: "warga", label: "Warga Umum" },
  { id: "relawan", label: "Relawan / Admin Desa" },
];

export default function Login() {
  const { loginUser, registerUser, showToast } = useApp();
  const [mode, setMode] = useState("masuk");
  const [role, setRole] = useState("relawan");
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const signedIn =
        mode === "masuk"
          ? await loginUser({ email: email.trim(), password: pass, role })
          : await registerUser({
              name: nama.trim(),
              email: email.trim(),
              password: pass,
              role,
            });
      navigate(signedIn?.role === "relawan" ? "/relawan" : "/");
    } catch (err) {
      showToast(err.message || "Autentikasi gagal");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="min-h-[calc(100vh-120px)] flex flex-col items-center justify-center px-4 py-8 sm:py-10">
      <div className="w-full max-w-[440px] bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-5 sm:p-7 space-y-5">
        <div className="grid grid-cols-2 bg-[#f2f4f7] p-1 rounded-xl" role="tablist" aria-label="Mode akses">
          {[["masuk", "Masuk"], ["daftar", "Daftar"]].map(([id, label]) => {
            const on = mode === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setMode(id)}
                className={`relative py-2.5 text-sm rounded-lg transition-all cursor-pointer ${
                  on ? "font-semibold bg-white text-[#17212f] shadow-sm" : "font-medium text-slate-500 hover:text-slate-800"
                }`}
              >
                {label}
                {on && <span className="absolute left-3 right-3 bottom-0 h-[2.5px] bg-[#16a36c] rounded-full" />}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Pilih peran">
          {ROLES.map((r) => {
            const on = role === r.id;
            return (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setRole(r.id)}
                className={`relative flex flex-col items-center justify-center gap-2 py-4 px-3 rounded-xl transition-all cursor-pointer ${
                  on
                    ? "border-2 border-[#169b65] bg-[#eefbf3] text-[#0d7a4f]"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                }`}
              >
                {on && (
                  <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-[#169b65] text-white flex items-center justify-center">
                    <CheckIcon className="w-3 h-3" strokeWidth={3} />
                  </span>
                )}
                <UsersIcon className={`w-6 h-6 ${on ? "text-[#129460]" : "text-slate-500"}`} strokeWidth={1.8} />
                <span className={`text-xs sm:text-[13px] text-center ${on ? "font-semibold" : "font-medium"}`}>{r.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={submit} className="space-y-4">
          {mode === "daftar" && (
            <div className="space-y-1.5">
              <label htmlFor="authNama" className="block text-sm font-medium text-slate-700">Nama Lengkap</label>
              <input id="authNama" type="text" value={nama} onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Budi Santoso" autoComplete="name" className={INPUT} />
            </div>
          )}
          <div className="space-y-1.5">
            <label htmlFor="authEmail" className="block text-sm font-medium text-slate-700">Email</label>
            <input id="authEmail" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="relawan@sumberarum.desa.id" autoComplete="email" className={INPUT} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="authPass" className="block text-sm font-medium text-slate-700">Kata Sandi</label>
            <input id="authPass" type="password" value={pass} onChange={(e) => setPass(e.target.value)}
              autoComplete={mode === "masuk" ? "current-password" : "new-password"}
              className={`${INPUT} tracking-widest`} />
          </div>
          <button type="submit" className="w-full py-3 rounded-xl bg-[#169b65] hover:bg-[#118355] text-white text-sm sm:text-[15px] font-semibold shadow-sm transition-colors cursor-pointer">
            {mode === "masuk" ? "Masuk ke Sistem" : "Daftar Akun Baru"}
          </button>
          <p className="text-center text-xs text-slate-500">Autentikasi JWT Terenkripsi</p>
        </form>
      </div>
    </section>
  );
}
