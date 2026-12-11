import { useState } from "react";
import { USE_MOCK } from "../lib/api.js";
import { useApp } from "../state/AppContext.jsx";
import ActionBoard from "../components/relawan/ActionBoard.jsx";
import UnverifiedReports from "../components/relawan/UnverifiedReports.jsx";
import ShelterMap from "../components/relawan/ShelterMap.jsx";
import ShelterForm from "../components/relawan/ShelterForm.jsx";
import TambahModal from "../components/relawan/TambahModal.jsx";
import { UserIcon, WarningIcon } from "../components/icons/Icons.jsx";

export default function DasborRelawan() {
  const {
    user,
    shelters,
    residents,
    reports,
    dashboardSummary,
    pendingVolunteers,
    approveVolunteer,
    advanceResident,
    addShelter,
    verifyReport,
  } = useApp();
  const [tambahOpen, setTambahOpen] = useState(false);

  // Proteksi fungsi administrasi & data pribadi kelompok rentan (Ketentuan Teknis Bab 7.1 & UU PDP).
  if (!USE_MOCK && !user) {
    return (
      <section className="max-w-[540px] mx-auto px-4 py-14">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <UserIcon size={24} />
          </div>
          <h1 className="text-lg font-bold text-[#17212f]">
            Akses Khusus Relawan / Admin Desa
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Dasbor operasi evakuasi kelompok rentan, pengelolaan kapasitas posko,
            dan verifikasi laporan warga memerlukan autentikasi akun{" "}
            <strong>Relawan Terverifikasi</strong>.
          </p>
          <a
            href="#/login"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#169b65] hover:bg-[#118355] text-white text-sm font-semibold shadow-sm transition-colors"
          >
            Masuk sebagai Relawan
          </a>
        </div>
      </section>
    );
  }

  if (!USE_MOCK && user && (user.role !== "relawan" || !user.isVerified)) {
    return (
      <section className="max-w-[540px] mx-auto px-4 py-14">
        <div className="bg-amber-50 rounded-2xl border border-amber-200 p-6 sm:p-7 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
            <WarningIcon size={24} />
          </div>
          <h1 className="text-lg font-bold text-amber-950">
            {user.role !== "relawan"
              ? "Akses Ditolak (Khusus Peran Relawan)"
              : "Menunggu Verifikasi Relawan Desa"}
          </h1>
          <p className="text-sm text-amber-900/90 leading-relaxed">
            {user.role !== "relawan"
              ? "Akun Anda terdaftar sebagai Warga. Demi perlindungan data pribadi kelompok rentan, hanya Relawan Desa terverifikasi yang dapat mengakses halaman ini."
              : "Akun relawan Anda sudah terdaftar namun masih menunggu persetujuan dari relawan/admin desa yang telah terverifikasi."}
          </p>
          <a
            href="#/"
            className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition-colors"
          >
            Kembali ke Beranda Warga
          </a>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {dashboardSummary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white rounded-xl border border-slate-200/90 px-4 py-3">
            <div className="text-xs text-slate-500">Warga Kelompok Rentan</div>
            <div className="text-xl font-bold text-[#17212f] mt-0.5">
              {dashboardSummary.totalResidents} Jiwa
            </div>
            <div className="text-[11px] text-amber-700 font-medium">
              {dashboardSummary.pendingResidents} menunggu jemput
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200/90 px-4 py-3">
            <div className="text-xs text-slate-500">Selesai Dievakuasi</div>
            <div className="text-xl font-bold text-[#0f7d52] mt-0.5">
              {dashboardSummary.evacuatedResidents} Jiwa
            </div>
            <div className="text-[11px] text-slate-500">
              {dashboardSummary.inProgressResidents} sedang dijemput
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200/90 px-4 py-3">
            <div className="text-xs text-slate-500">Okupansi Posko Desa</div>
            <div className="text-xl font-bold text-[#17212f] mt-0.5">
              {dashboardSummary.totalShelterOccupied}/{dashboardSummary.totalShelterCapacity}
            </div>
            <div className="text-[11px] text-emerald-700 font-medium">
              Sisa kuota: {dashboardSummary.availableShelterCapacity} jiwa
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200/90 px-4 py-3">
            <div className="text-xs text-slate-500">Moderasi Laporan Warga</div>
            <div className="text-xl font-bold text-[#17212f] mt-0.5">
              {dashboardSummary.pendingReports} Antrean
            </div>
            <div className="text-[11px] text-slate-500">
              {dashboardSummary.verifiedReports} laporan terverifikasi
            </div>
          </div>
        </div>
      )}

      {pendingVolunteers.length > 0 && (
        <div className="bg-amber-50/90 rounded-2xl border border-amber-200 p-4 space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-900">
            Verifikasi Pendaftar Relawan Baru ({pendingVolunteers.length})
          </div>
          <div className="space-y-2">
            {pendingVolunteers.map((vol) => (
              <div
                key={vol.id}
                className="flex items-center justify-between gap-3 bg-white rounded-xl border border-amber-200/80 px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-800 truncate">
                    {vol.name}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {vol.email} {vol.region ? `• ${vol.region}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => approveVolunteer(vol.id)}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-[#169b65] hover:bg-[#118355] text-white text-xs font-semibold cursor-pointer"
                >
                  Setujui Relawan
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 flex flex-col gap-4">
          <ActionBoard
            shelters={shelters}
            residents={residents}
            onAdvance={advanceResident}
            onAdd={() => setTambahOpen(true)}
          />
          <UnverifiedReports reports={reports} onVerify={verifyReport} />
        </div>

        <div className="lg:col-span-4 flex flex-col gap-5">
          <ShelterMap shelters={shelters} />
          <ShelterForm onSave={addShelter} />
        </div>
      </div>

      {tambahOpen && <TambahModal onClose={() => setTambahOpen(false)} />}
    </section>
  );
}
