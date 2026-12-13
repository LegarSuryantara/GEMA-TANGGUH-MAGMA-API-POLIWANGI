import { useApp } from "../../state/AppContext.jsx";
import { buildEmergencyProtocol } from "../../lib/emergencyProtocol.js";

const CONTACTS = [
  {
    label: "Posko Desa",
    value: "0812-3456-7890",
    href: "tel:+6281234567890",
    className:
      "bg-[#e8f8ef] border-[#9ce2be] text-[#0f7d52] hover:bg-[#ddf5e7]",
  },
  {
    label: "BPBD Kab",
    value: "112",
    href: "tel:112",
    className:
      "bg-[#fef3dc] border-[#f3d19c] text-[#9a4d09] hover:bg-[#fdebc4]",
  },
  {
    label: "Ambulans Destana",
    value: "Lewat Posko Desa",
    href: "tel:+6281234567890",
    className:
      "bg-[#fdecec] border-[#f8cbcb] text-[#b93838] hover:bg-[#fbe0e0]",
  },
];

export default function ProtocolCard({
  hazardKind = "gunung",
  activeVolcano = null,
  hazardModel = null,
  selectedEvent = null,
  loading = false,
}) {
  const { raungStatus, hazardsLoading } = useApp();
  const volcano = activeVolcano || raungStatus;
  const protocol = buildEmergencyProtocol({
    hazardKind,
    volcano,
    hazardModel,
    selectedEvent,
    loading: loading || (hazardsLoading && !volcano && !hazardModel),
  });

  return (
    <section
      aria-labelledby="protokolTitle"
      className="rounded-2xl bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <h2 id="protokolTitle" className="text-[15px] font-bold text-[#17212f]">
            {protocol.title}
          </h2>
          <p className="text-[12px] text-slate-600">{protocol.subtitle}</p>
        </div>
        {protocol.badgeLabel && (
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${protocol.badgeClass}`}
          >
            {protocol.badgeLabel}
          </span>
        )}
      </div>

      <ol className="space-y-2 list-none">
        {protocol.steps.map((step, index) => (
          <li
            key={step}
            className="flex items-start gap-2.5 px-2.5 py-2 rounded-lg bg-slate-50/80 border border-slate-100 text-[13px] text-slate-800 leading-snug"
          >
            <span className="mt-0.5 w-5 h-5 rounded-full bg-[#e8f8ef] border border-[#9ce2be] text-[#0f7d52] text-[11px] font-bold flex items-center justify-center shrink-0">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      {protocol.officialNote && (
        <div className="rounded-xl bg-[#fffaf2] border border-[#f5d5a8] px-3 py-2 text-[12px] text-slate-700 max-h-24 overflow-y-auto">
          <span className="font-semibold text-[#9a4d09]">Rekomendasi PVMBG: </span>
          <span className="whitespace-pre-line">{protocol.officialNote}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {CONTACTS.map(({ label, value, href, className }) => (
          <a
            key={label}
            href={href}
            className={`flex flex-col gap-0.5 px-3 py-2.5 rounded-xl border transition-colors ${className}`}
          >
            <span className="text-[12px] font-semibold">{label}</span>
            <span className="text-[13px] font-bold">{value}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
