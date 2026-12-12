import { useApp } from "../../context/AppContext.jsx";
import { formatIndoDateTime } from "../../lib/magmaView.js";

export default function AntiHoaksCard() {
  const { raungStatus, latestEruption, hazardsLoading } = useApp();
  const volcanoName = raungStatus?.name || "Gunung Raung";
  const officialLevel =
    raungStatus?.levelLabel ||
    (hazardsLoading ? "Memuat dari MAGMA Indonesia..." : "Sesuai rilis resmi MAGMA Indonesia, PVMBG");
  const levelSince = raungStatus?.levelSince || "-";

  return (
    <div className="rounded-2xl bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wider uppercase text-[#129460]">
          KLARIFIKASI RESMI &amp; ANTI-HOAKS
        </span>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#e8f8ef] text-[#0f7d52]">
          MAGMA PVMBG
        </span>
      </div>

      <h2 className="text-lg font-bold text-[#17212f]">
        Cek Fakta {volcanoName}
      </h2>

      <div className="space-y-2.5">
        <div className="rounded-xl bg-[#fef2f2] border border-[#fecaca] p-3 space-y-1">
          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#dc2626] text-white">
            WASPADA HOAKS
          </span>
          <p className="text-[13px] font-semibold text-slate-800">
            &quot;Kabar kenaikan status mendadak atau penutupan jalur evakuasi tanpa rilis resmi.&quot;
          </p>
          <p className="text-[12px] text-slate-600">
            Fakta Resmi: Status {volcanoName} pada sumber resmi{" "}
            <strong>MAGMA Indonesia, PVMBG</strong> tercatat{" "}
            <strong>{officialLevel}</strong> (tercatat sejak {levelSince}).
          </p>
        </div>

        <div className="rounded-xl bg-[#eefbf3] border border-[#b7e9ce] p-3 space-y-1">
          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#16a36c] text-white">
            DATA RESMI TERKINI
          </span>
          <p className="text-[13px] font-semibold text-slate-800">
            {latestEruption
              ? `VEN terbaru nasional: Gunung ${latestEruption.volcanoName} (${latestEruption.levelLabel || "MAGMA"})`
              : "Rujuk selalu publikasi resmi MAGMA Indonesia & BPBD setempat."}
          </p>
          <p className="text-[12px] text-slate-600">
            {latestEruption
              ? `Waktu kejadian VEN: ${formatIndoDateTime(latestEruption.occurredAt)}.`
              : "Sumber: MAGMA Indonesia, PVMBG. Bukan merupakan kanal peringatan resmi PVMBG."}
          </p>
        </div>
      </div>
    </div>
  );
}
