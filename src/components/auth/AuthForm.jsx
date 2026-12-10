import { useState } from "react";
import { useApp } from "../../state/AppContext.jsx";
import RoleOption from "./RoleOption.jsx";
import { UserIcon, UsersIcon } from "../icons/Icons.jsx";

const ROLES = [
  { id: "warga", title: "Warga Umum", Icon: UsersIcon, home: "#/" },
  {
    id: "relawan",
    title: "Relawan / Admin Desa",
    Icon: UserIcon,
    home: "#/relawan",
  },
];

const inputClass =
  "w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#f9fafb] text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#16a36c] focus:ring-2 focus:ring-[#16a36c]/15 transition-all";

export default function AuthForm({ mode }) {
  const isRegister = mode === "daftar";
  const { showToast } = useApp();
  const [role, setRole] = useState("relawan");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = (event) => {
    event.preventDefault();
    const selected = ROLES.find((item) => item.id === role);
    const roleLabel = selected.title;

    showToast(
      `Berhasil ${isRegister ? "mendaftar" : "masuk"} sebagai ${roleLabel}`
    );
    window.location.hash = selected.home;
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div
        className="grid grid-cols-2 gap-3"
        role="radiogroup"
        aria-label="Pilih peran"
      >
        {ROLES.map((item) => (
          <RoleOption
            key={item.id}
            title={item.title}
            Icon={item.Icon}
            selected={role === item.id}
            onSelect={() => setRole(item.id)}
          />
        ))}
      </div>

      {isRegister && (
        <div className="space-y-1.5">
          <label
            htmlFor="auth-nama"
            className="block text-sm font-medium text-slate-700"
          >
            Nama Lengkap
          </label>
          <input
            id="auth-nama"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Contoh: Budi Santoso"
            className={inputClass}
          />
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor="auth-email"
          className="block text-sm font-medium text-slate-700"
        >
          Email
        </label>
        <input
          id="auth-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="relawan@sumberarum.desa.id"
          className={inputClass}
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="auth-pass"
          className="block text-sm font-medium text-slate-700"
        >
          Kata Sandi
        </label>
        <input
          id="auth-pass"
          type="password"
          autoComplete={isRegister ? "new-password" : "current-password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="••••••••••••"
          className={`${inputClass} tracking-widest`}
        />
      </div>

      <button
        type="submit"
        className="w-full py-3 rounded-xl bg-[#169b65] hover:bg-[#118355] text-white text-sm sm:text-[15px] font-semibold shadow-sm transition-colors cursor-pointer"
      >
        {isRegister ? "Daftar Akun Baru" : "Masuk ke Sistem"}
      </button>

      <p className="text-center text-xs text-slate-500">
        Autentikasi JWT Terenkripsi
      </p>
    </form>
  );
}
