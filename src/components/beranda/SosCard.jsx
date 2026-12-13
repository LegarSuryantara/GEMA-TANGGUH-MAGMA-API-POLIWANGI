import { useEffect, useState } from "react";
import { useApp } from "../../state/AppContext.jsx";
import { formatSosPeople } from "../../lib/sosUtils.js";
import { BroadcastIcon } from "../icons/Icons.jsx";
import { validateSosInput } from "../../lib/formSecurity.js";

const QUICK_TAGS = [
  "Lansia",
  "Ibu Hamil",
  "Disabilitas",
  "Anak/Balita",
  "Kursi Roda",
  "Tandu",
  "Butuh Oksigen",
];

const STATUS_TEXT = {
  menunggu:
    "SOS aktif & menunggu verifikasi relawan • Titik GPS sudah masuk ke Dasbor Relawan",
  terverifikasi: "Terverifikasi relawan • Armada evakuasi sedang menuju lokasi Anda",
  terjemput: "Sudah dijemput • Keluarga dibawa ke posko aman",
  dibatalkan: "Permintaan SOS dibatalkan oleh pengirim",
};

const inputClass =
  "w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#16a36c]";

export default function SosCard() {
  const {
    user,
    sos,
    sosProfile,
    isSosAktif,
    saveSosProfile,
    sendSos,
    updateSosDetails,
    cancelSos,
    resetSos,
  } = useApp();

  const [sending, setSending] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [draftName, setDraftName] = useState(sosProfile.name || user?.name || "");
  const [draftAddress, setDraftAddress] = useState(sosProfile.address || "");
  const [draftPeople, setDraftPeople] = useState(sosProfile.peopleCount || "");
  const [draftTags, setDraftTags] = useState(sosProfile.tags || []);

  // Input opsional pasca-SOS terkirim.
  const [postAddress, setPostAddress] = useState(sos.address || "");
  const [postPeople, setPostPeople] = useState(sos.peopleCount || "");
  const [postErrors, setPostErrors] = useState({});
  const [profileErrors, setProfileErrors] = useState({});
  const [savingDetail, setSavingDetail] = useState(false);

  useEffect(() => {
    setDraftName(sosProfile.name || user?.name || "");
    setDraftAddress(sosProfile.address || "");
    setDraftPeople(sosProfile.peopleCount || "");
    setDraftTags(sosProfile.tags || []);
  }, [sosProfile, user]);

  useEffect(() => {
    setPostAddress(sos.address || "");
    setPostPeople(sos.peopleCount || "");
  }, [sos.id, sos.address, sos.peopleCount]);

  const cancelled = sos.status === "dibatalkan";
  const finished = sos.status === "terjemput" || cancelled;
  const hasProfile = Boolean(
    sosProfile.address || sosProfile.peopleCount || (sosProfile.tags && sosProfile.tags.length > 0)
  );

  const toggleDraftTag = (tag) => {
    setDraftTags((list) =>
      list.includes(tag) ? list.filter((item) => item !== tag) : [...list, tag]
    );
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    const check = validateSosInput({
      name: draftName,
      address: draftAddress,
      peopleCount: draftPeople,
    });
    if (!check.ok) {
      setProfileErrors(check.errors);
      return;
    }
    setProfileErrors({});
    saveSosProfile({
      name: check.payload.name,
      address: check.payload.address,
      peopleCount: check.payload.peopleCount,
      tags: draftTags,
    });
    setProfileOpen(false);
  };

  const handleQuickSend = async () => {
    setSending(true);
    try {
      await sendSos();
    } finally {
      setSending(false);
    }
  };

  const handleTogglePostTag = async (tag) => {
    const current = Array.isArray(sos.tags) ? sos.tags : [];
    const next = current.includes(tag)
      ? current.filter((t) => t !== tag)
      : [...current, tag];
    const check = validateSosInput({
      address: postAddress,
      peopleCount: postPeople,
    });
    await updateSosDetails({
      tags: next,
      ...(check.ok
        ? {
            address: check.payload.address,
            peopleCount: check.payload.peopleCount,
          }
        : {}),
    });
  };

  const commitPostDetail = async () => {
    if (savingDetail) return;
    const addrChanged = postAddress.trim() !== String(sos.address || "").trim();
    const peopleChanged = postPeople.trim() !== String(sos.peopleCount || "").trim();
    if (!addrChanged && !peopleChanged) return;
    const check = validateSosInput({
      address: postAddress,
      peopleCount: postPeople,
    });
    if (!check.ok) {
      setPostErrors(check.errors);
      return;
    }
    setPostErrors({});
    setSavingDetail(true);
    try {
      await updateSosDetails({
        address: check.payload.address,
        peopleCount: check.payload.peopleCount,
      });
    } finally {
      setSavingDetail(false);
    }
  };

  const handleSavePostDetail = async (e) => {
    e.preventDefault();
    if (savingDetail) return;
    const check = validateSosInput({
      address: postAddress,
      peopleCount: postPeople,
    });
    if (!check.ok) {
      setPostErrors(check.errors);
      return;
    }
    setPostErrors({});
    setSavingDetail(true);
    try {
      await updateSosDetails({
        address: check.payload.address,
        peopleCount: check.payload.peopleCount,
      });
    } finally {
      setSavingDetail(false);
    }
  };

  const activeTags =
    sos.status !== "idle"
      ? Array.isArray(sos.tags)
        ? sos.tags
        : []
      : Array.isArray(sosProfile.tags)
        ? sosProfile.tags
        : [];
  const peopleLabel = formatSosPeople(
    sos.status !== "idle" ? sos.peopleCount : sosProfile.peopleCount
  );

  return (
    <section
      id="sosCard"
      aria-labelledby="sosTitle"
      className="rounded-2xl bg-white border-2 border-[#f3b4b4] shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3.5"
    >
      <div className="space-y-1">
        <p className="text-[11px] font-semibold tracking-wider uppercase text-[#b42323]">
          Tombol SOS Keluarga (1-Klik Darurat)
        </p>
        <h2
          id="sosTitle"
          className="text-[17px] font-bold text-[#17212f] leading-tight"
        >
          Minta Jemput Evakuasi
        </h2>
        <p className="text-[13px] text-slate-600">
          {sos.status !== "idle" ? (
            <>
              {sos.address ? `Patokan: ${sos.address} • ` : ""}
              Koordinat GPS:{" "}
              {Number.isFinite(Number(sos.lat)) && Number.isFinite(Number(sos.lng))
                ? `${Number(sos.lat).toFixed(4)}, ${Number(sos.lng).toFixed(4)}`
                : "-"}
              {peopleLabel ? ` • ${peopleLabel}` : ""}
            </>
          ) : hasProfile ? (
            <>
              Profil tersimpan:{" "}
              {sosProfile.address ? `Patokan ${sosProfile.address}` : "Lokasi via GPS otomatis"}
              {peopleLabel ? ` • ${peopleLabel}` : ""}
            </>
          ) : (
            "Tanpa wajib isi form — cukup tekan 1 klik, koordinat GPS otomatis dikirim ke Relawan Desa."
          )}
        </p>
      </div>

      {activeTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {activeTags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#f4f6f8] border border-slate-200/80 text-xs font-medium text-slate-700"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {sos.status !== "idle" && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-lg border px-3 py-2 text-[13px] font-medium ${
            cancelled
              ? "bg-slate-100 border-slate-200 text-slate-600"
              : sos.status === "terjemput"
                ? "bg-[#e8f8ef] border-[#9ce2be] text-[#0f7d52]"
                : "bg-[#fdecec] border-[#f8cbcb] text-[#b93838]"
          }`}
        >
          {STATUS_TEXT[sos.status]}
        </div>
      )}

      {/* Detail cepat opsional SETELAH SOS terkirim (tanpa menghalangi 1-klik SOS) */}
      {isSosAktif && (
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2.5">
          <p className="text-[11.5px] font-semibold text-slate-700">
            Lengkapi kondisi keluarga agar relawan bawa alat tepat (opsional — tap bila sempat):
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TAGS.map((tag) => {
              const selected = (sos.tags || []).includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleTogglePostTag(tag)}
                  className={
                    selected
                      ? "px-2.5 py-1 rounded-full text-xs font-semibold bg-[#e8f8ef] border border-[#169b65] text-[#0f7d52] cursor-pointer"
                      : "px-2.5 py-1 rounded-full text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                  }
                >
                  {selected ? `✓ ${tag}` : `+ ${tag}`}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSavePostDetail} noValidate className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1 items-end">
            <div className="sm:col-span-6 space-y-1">
              <label htmlFor="sos-post-patokan" className="block text-[11px] font-semibold text-slate-600">
                Patokan / Alamat Lokasi
              </label>
              <input
                id="sos-post-patokan"
                value={postAddress}
                maxLength={200}
                disabled={savingDetail}
                aria-invalid={Boolean(postErrors.address)}
                onChange={(e) => {
                  setPostAddress(e.target.value);
                  setPostErrors((prev) => ({ ...prev, address: undefined }));
                }}
                onBlur={commitPostDetail}
                placeholder="Mis. Dekat pos ronda / depan masjid"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-4 space-y-1">
              <label htmlFor="sos-post-orang" className="block text-[11px] font-semibold text-slate-600">
                Jumlah Orang
              </label>
              <input
                id="sos-post-orang"
                value={postPeople}
                maxLength={80}
                disabled={savingDetail}
                aria-invalid={Boolean(postErrors.peopleCount)}
                onChange={(e) => {
                  setPostPeople(e.target.value);
                  setPostErrors((prev) => ({ ...prev, peopleCount: undefined }));
                }}
                onBlur={commitPostDetail}
                placeholder="Mis. 6"
                className={inputClass}
              />
            </div>
            <button
              type="submit"
              disabled={savingDetail}
              className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold sm:col-span-2 cursor-pointer disabled:opacity-60"
            >
              {savingDetail ? "..." : "Simpan"}
            </button>
          </form>
          {(postErrors.address || postErrors.peopleCount) && (
            <p role="alert" className="text-[11px] font-medium text-rose-600">
              {postErrors.address || postErrors.peopleCount}
            </p>
          )}
        </div>
      )}

      {/* Profil pra-bencana opsional (diatur jauh hari saat kondisi aman) */}
      {sos.status === "idle" && profileOpen && (
        <form
          onSubmit={handleSaveProfile}
          noValidate
          className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Profil Keluarga Siaga (tersimpan di perangkat untuk SOS 1-klik)
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              value={draftName}
              maxLength={120}
              aria-invalid={Boolean(profileErrors.name)}
              onChange={(e) => {
                setDraftName(e.target.value);
                setProfileErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder="Nama keluarga / pelapor (opsional)"
              className={inputClass}
            />
            <input
              value={draftPeople}
              maxLength={80}
              aria-invalid={Boolean(profileErrors.peopleCount)}
              onChange={(e) => {
                setDraftPeople(e.target.value);
                setProfileErrors((prev) => ({ ...prev, peopleCount: undefined }));
              }}
              placeholder="Jumlah orang (mis. 6)"
              className={inputClass}
            />
          </div>
          <input
            value={draftAddress}
            maxLength={200}
            aria-invalid={Boolean(profileErrors.address)}
            onChange={(e) => {
              setDraftAddress(e.target.value);
              setProfileErrors((prev) => ({ ...prev, address: undefined }));
            }}
            placeholder="Patokan / alamat rumah RT-RW (opsional)"
            className={inputClass}
          />
          {(profileErrors.name || profileErrors.address || profileErrors.peopleCount) && (
            <p role="alert" className="text-[11px] font-medium text-rose-600">
              {profileErrors.name || profileErrors.address || profileErrors.peopleCount}
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TAGS.map((tag) => {
              const selected = draftTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleDraftTag(tag)}
                  className={
                    selected
                      ? "px-2.5 py-1 rounded-full text-xs font-semibold bg-[#e8f8ef] border border-[#169b65] text-[#0f7d52] cursor-pointer"
                      : "px-2.5 py-1 rounded-full text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                  }
                >
                  {selected ? `✓ ${tag}` : `+ ${tag}`}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setProfileOpen(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#169b65] hover:bg-[#118355] text-white text-xs font-semibold cursor-pointer"
            >
              Simpan Profil Keluarga
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {sos.status === "idle" && (
          <>
            <button
              type="button"
              disabled={sending}
              onClick={handleQuickSend}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-60 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
            >
              <BroadcastIcon size={16} />
              <span>{sending ? "Mengirim Lokasi GPS..." : "Kirim SOS / Minta Jemput"}</span>
            </button>
            <button
              type="button"
              onClick={() => setProfileOpen((o) => !o)}
              className="w-full sm:w-auto px-3.5 py-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              {profileOpen
                ? "Tutup Profil"
                : hasProfile
                  ? "Ubah Profil Keluarga"
                  : "Atur Profil Keluarga (Opsional)"}
            </button>
          </>
        )}

        {isSosAktif && (
          <button
            type="button"
            onClick={cancelSos}
            className="w-full sm:w-auto px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            Batalkan SOS
          </button>
        )}

        {finished && (
          <button
            type="button"
            onClick={resetSos}
            className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Buat Permintaan SOS Baru
          </button>
        )}
      </div>
    </section>
  );
}
