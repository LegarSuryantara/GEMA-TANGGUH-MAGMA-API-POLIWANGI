import { useApp } from "../../context/AppContext.jsx";
import { formatIndoDateTime } from "../../lib/magmaView.js";

export default function AntiHoaksCard() {
  const { hazardsPayload, raungStatus, latestEruption, hazardsLoading } = useApp();

  const categories = hazardsPayload?.categories || [];
  const gunungCat = categories.find((c) => c.id === "gunung");
  const gempaCat = categories.find((c) => c.id === "gempa");
  const tsunamiCat = categories.find((c) => c.id === "tsunami");
  const longsorCat = categories.find((c) => c.id === "longsor");

  const volcanoes = Array.isArray(gunungCat?.items) ? gunungCat.items : [];
  const highestVolcanoes = volcanoes.filter((v) => Number(v.level) >= 3);
  const latestGempa = gempaCat?.items?.[0] || null;
  const latestTsunami = tsunamiCat?.items?.[0] || null;
  const latestLongsor = longsorCat?.items?.[0] || null;

  const raungName = raungStatus?.name || "Gunung Raung";
  const raungLevel =
    raungStatus?.levelLabel ||
    (hazardsLoading ? "Memuat dari MAGMA Indonesia..." : "Menunggu sinkronisasi API MAGMA");

  return (
    <div className="rounded-2xl bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wider uppercase text-[#129460]">
          KLARIFIKASI RESMI &amp; FAKTA TERBARU MAGMA
        </span>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#e8f8ef] text-[#0f7d52]">
          MAGMA PVMBG
        </span>
      </div>

      <h2 className="text-lg font-bold text-[#17212f]">
        Cek Fakta Bencana Geologi Terbaru
      </h2>

      <div className="space-y-2.5">
        {/* 1. Fakta Gunung Api */}
        <div className="rounded-xl bg-[#eefbf3] border border-[#b7e9ce] p-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#16a36c] text-white">
              GUNUNG API • {volcanoes.length || 0} TERDATA
            </span>
            <span className="text-[11px] text-slate-500">
              {gunungCat?.fetchedAt ? formatIndoDateTime(gunungCat.fetchedAt) : "-"}
            </span>
          </div>
          <p className="text-[13px] font-semibold text-slate-800">
            Gunung {raungName}: {raungLevel}
            {raungStatus?.levelSince ? ` (sejak ${raungStatus.levelSince})` : ""}
          </p>
          <p className="text-[12px] text-slate-600">
            {highestVolcanoes.length > 0
              ? `Gunung berstatus Siaga/Awas nasional (${highestVolcanoes.length}): ${highestVolcanoes
                  .slice(0, 5)
                  .map((v) => `${v.name} (${v.levelLabel})`)
                  .join(", ")}. `
              : ""}
            {latestEruption
              ? `VEN terakhir tercatat pada G. ${latestEruption.volcanoName} (${formatIndoDateTime(
                  latestEruption.occurredAt
                )}).`
              : "Belum ada letusan aktif terbaru di cache."}
          </p>
        </div>

        {/* 2. Fakta Gempa Bumi */}
        <div className="rounded-xl bg-[#fffaf2] border border-[#f5d5a8] p-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#d97706] text-white">
              GEMPA BUMI • {gempaCat?.items?.length || 0} KEJADIAN
            </span>
            <span className="text-[11px] text-slate-500">
              {latestGempa?.occurredAt ? formatIndoDateTime(latestGempa.occurredAt) : "-"}
            </span>
          </div>
          <p className="text-[13px] font-semibold text-slate-800">
            {latestGempa
              ? `${latestGempa.title || latestGempa.location || "Gempa Terkini"}${
                  latestGempa.magnitude ? ` (M ${latestGempa.magnitude})` : ""
                }`
              : "Belum ada laporan gempa bumi terbaru di cache MAGMA."}
          </p>
          {latestGempa && (
            <p className="text-[12px] text-slate-600">
              Kedalaman: {latestGempa.depthKm ?? "-"} km • Potensi Tsunami:{" "}
              <strong>{latestGempa.tsunamiPotential ? "Berpotensi Tsunami" : "Tidak Berpotensi"}</strong>
            </p>
          )}
        </div>

        {/* 3. Fakta Kajian Tsunami */}
        <div className="rounded-xl bg-[#f0f9ff] border border-[#bae6fd] p-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#0284c7] text-white">
              KAJIAN TSUNAMI • {tsunamiCat?.items?.length || 0} AKTIF
            </span>
            <span className="text-[11px] text-slate-500">
              {tsunamiCat?.fetchedAt ? formatIndoDateTime(tsunamiCat.fetchedAt) : "-"}
            </span>
          </div>
          <p className="text-[13px] font-semibold text-slate-800">
            {latestTsunami
              ? `${latestTsunami.title || latestTsunami.location} (M ${latestTsunami.magnitude || "-"})`
              : "Tidak ada kejadian gempa berpotensi tsunami pada rilis MAGMA terakhir."}
          </p>
        </div>

        {/* 4. Fakta Gerakan Tanah (Longsor) */}
        <div className="rounded-xl bg-[#fef3dc] border border-[#f3d19c] p-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#b45309] text-white">
              GERAKAN TANAH • {longsorCat?.items?.length || 0} LAPORAN
            </span>
            <span className="text-[11px] text-slate-500">
              {latestLongsor?.occurredAt ? formatIndoDateTime(latestLongsor.occurredAt) : "-"}
            </span>
          </div>
          <p className="text-[13px] font-semibold text-slate-800">
            {latestLongsor
              ? latestLongsor.title || "Tanggapan Gerakan Tanah PVMBG"
              : "Belum ada laporan gerakan tanah terbaru di cache MAGMA."}
          </p>
          {latestLongsor && (
            <p className="text-[12px] text-slate-600">
              Wilayah:{" "}
              {[latestLongsor.village, latestLongsor.district, latestLongsor.regency, latestLongsor.province]
                .filter(Boolean)
                .join(", ") || "-"}
            </p>
          )}
        </div>

        {/* Pengingat Anti-Hoaks */}
        <div className="rounded-xl bg-[#fef2f2] border border-[#fecaca] p-3 text-[12px] text-slate-700">
          <strong className="text-[#b91c1c]">Verifikasi Hoaks:</strong> Abaikan pesan berantai tanpa
          sumber resmi. Sumber rujukan tunggal: <strong>MAGMA Indonesia, PVMBG</strong>{" "}
          (aplikasi ini bukan kanal peringatan resmi PVMBG).
        </div>
      </div>
    </div>
  );
}
