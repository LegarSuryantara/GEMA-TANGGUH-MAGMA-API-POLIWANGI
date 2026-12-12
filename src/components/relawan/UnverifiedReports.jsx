import { WarningIcon } from "../icons/Icons.jsx";

export default function UnverifiedReports({ reports, onVerify }) {
  const pending = reports.filter((report) => !report.verified).length;

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <h2 className="text-sm font-semibold text-slate-600">
          Laporan Lapangan Baru (Belum Terverifikasi)
        </h2>
        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 shrink-0">
          {pending} belum diverifikasi
        </span>
      </div>

      <div className="space-y-2.5">
        {reports.map((report) =>
          report.verified ? (
            <div
              key={report.id}
              className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-[#b7e9ce] bg-[#eefbf3]"
            >
              <div className="flex items-center gap-2.5 text-sm font-medium text-[#0f7d52] min-w-0">
                <span className="shrink-0">✓</span>
                <span className="truncate">
                  {report.type} - {report.location}
                </span>
              </div>
              <span className="text-xs font-semibold text-[#0f7d52] shrink-0">
                Terverifikasi
              </span>
            </div>
          ) : (
            <div
              key={report.id}
              className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200/90 bg-white"
            >
              <div className="flex items-center gap-2.5 text-sm font-semibold text-[#17212f] min-w-0">
                <WarningIcon
                  size={16}
                  className="text-[#d97706] shrink-0"
                />
                <span className="truncate">
                  {report.type} - {report.location}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onVerify(report.id)}
                className="shrink-0 px-3.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                Verifikasi
              </button>
            </div>
          )
        )}
      </div>
    </section>
  );
}
