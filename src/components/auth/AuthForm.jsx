import { useState } from "react";
import { useApp } from "../../state/AppContext.jsx";
import RoleOption from "./RoleOption.jsx";
import { UserIcon, UsersIcon } from "../icons/Icons.jsx";
import { validateAuthInput } from "../../lib/formSecurity.js";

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
  "w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#f9fafb] text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#16a36c] focus:ring-2 focus:ring-[#16a36c]/15 transition-all disabled:opacity-60";

export default function AuthForm({ mode }) {
  const isRegister = mode === "daftar";
  const { loginUser, registerUser } = useApp();
  const [role, setRole] = useState("relawan");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const fillDemo = (demoRole) => {
    setRole(demoRole);
    setEmail(demoRole === "relawan" ? "relawan@demo.id" : "warga@demo.id");
    setPassword(demoRole === "relawan" ? "relawan123" : "warga123");
    setErrorMsg("");
    setFieldErrors({});
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const check = validateAuthInput({
      mode: isRegister ? "daftar" : "masuk",
      name,
      email,
      password,
      role,
    });
    if (!check.ok) {
      setFieldErrors(check.errors);
      setErrorMsg(Object.values(check.errors)[0] || "Periksa kembali data Anda.");
      return;
    }

    setFieldErrors({});
    setErrorMsg("");
    setSubmitting(true);
    try {
      const selected = ROLES.find((item) => item.id === check.payload.role);
      if (isRegister) {
        await registerUser({
          name: check.payload.name,
          email: check.payload.email,
          password: check.payload.password,
          role: check.payload.role,
        });
      } else {
        await loginUser({
          email: check.payload.email,
          password: check.payload.password,
          role: check.payload.role,
        });
      }
      window.location.hash = selected.home;
    } catch (err) {
      setErrorMsg(err.message || "Gagal memproses autentikasi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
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
            onSelect={() => {
              setRole(item.id);
              setErrorMsg("");
            }}
          />
        ))}
      </div>

      {!isRegister && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
          <span>Akun Demo Cepat:</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fillDemo("warga")}
              className="px-2.5 py-1 rounded-md bg-white border border-slate-200 hover:border-emerald-400 font-medium text-slate-700 cursor-pointer"
            >
              Warga
            </button>
            <button
              type="button"
              onClick={() => fillDemo("relawan")}
              className="px-2.5 py-1 rounded-md bg-white border border-slate-200 hover:border-emerald-400 font-medium text-slate-700 cursor-pointer"
            >
              Relawan
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700"
        >
          {errorMsg}
        </div>
      )}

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
            required
            minLength={2}
            maxLength={120}
            disabled={submitting}
            aria-invalid={Boolean(fieldErrors.name)}
            autoComplete="name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setFieldErrors((prev) => ({ ...prev, name: undefined }));
            }}
            placeholder="Contoh: Budi Santoso"
            className={inputClass}
          />
          {fieldErrors.name && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {fieldErrors.name}
            </p>
          )}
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
          required
          maxLength={191}
          disabled={submitting}
          aria-invalid={Boolean(fieldErrors.email)}
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setFieldErrors((prev) => ({ ...prev, email: undefined }));
          }}
          placeholder="relawan@demo.id"
          className={inputClass}
        />
        {fieldErrors.email && (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {fieldErrors.email}
          </p>
        )}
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
          required
          minLength={isRegister ? 8 : 1}
          maxLength={128}
          disabled={submitting}
          aria-invalid={Boolean(fieldErrors.password)}
          autoComplete={isRegister ? "new-password" : "current-password"}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setFieldErrors((prev) => ({ ...prev, password: undefined }));
          }}
          placeholder={isRegister ? "Minimal 8 karakter" : "••••••••"}
          className={inputClass}
        />
        {fieldErrors.password && (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {fieldErrors.password}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-3 rounded-xl bg-[#169b65] hover:bg-[#118355] disabled:opacity-60 text-white text-sm sm:text-[15px] font-semibold shadow-sm transition-colors cursor-pointer"
      >
        {submitting
          ? "Memproses..."
          : isRegister
            ? "Daftar Akun Baru"
            : "Masuk ke Sistem"}
      </button>

      <p className="text-center text-xs text-slate-500">
        Autentikasi JWT HS256 • Token disimpan hanya di memori sesi
      </p>
    </form>
  );
}
