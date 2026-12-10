export default function AntiHoaksCard() {
  return (
    <div className="rounded-2xl bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wider uppercase text-[#129460]">
          KLARIFIKASI RESMI &amp; ANTI-HOAKS
        </span>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#e8f8ef] text-[#0f7d52]">
          Terverifikasi
        </span>
      </div>

      <h2 className="text-lg font-bold text-[#17212f]">
        Cek Fakta Gunung Raung
      </h2>

      <div className="space-y-2.5">
        <div className="rounded-xl bg-[#fef2f2] border border-[#fecaca] p-3 space-y-1">
          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#dc2626] text-white">
            HOAKS
          </span>
          <p className="text-[13px] font-semibold text-slate-800">
            "Status Gunung Raung naik ke Level IV (Awas) dan jalur evakuasi
            ditutup total."
          </p>
          <p className="text-[12px] text-slate-600">
            Fakta: Status resmi PVMBG masih{" "}
            <strong>Level III (Siaga)</strong> dengan radius bahaya 5 km. Jalur
            menuju Balai Desa tetap terbuka.
          </p>
        </div>

        <div className="rounded-xl bg-[#eefbf3] border border-[#b7e9ce] p-3 space-y-1">
          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#16a36c] text-white">
            FAKTA
          </span>
          <p className="text-[13px] font-semibold text-slate-800">
            Hujan abu tipis mengarah ke Barat Daya (Desa Sumberarum).
          </p>
          <p className="text-[12px] text-slate-600">
            Sesuai laporan VONA: ORANGE terbaru dari MAGMA Indonesia.
          </p>
        </div>
      </div>
    </div>
  );
}
