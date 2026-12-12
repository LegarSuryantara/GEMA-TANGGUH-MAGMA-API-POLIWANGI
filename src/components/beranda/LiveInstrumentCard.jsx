import { useEffect, useState } from "react";

// Goyangan seismograf tiruan, diperbarui tiap 400 ms seperti mockup.
function useSeismographPoints() {
  const [points, setPoints] = useState("");

  useEffect(() => {
    const draw = () => {
      const phase = Date.now() / 300;
      const next = [];
      for (let x = 0; x <= 300; x += 3) {
        const burst = Math.exp(-Math.pow((x - 200) / 55, 2));
        const amplitude = 4 + 18 * burst;
        const wave =
          Math.sin(x * 0.7 + phase) * 0.6 + (Math.random() - 0.5) * 0.4;
        next.push(`${x},${(30 - wave * amplitude).toFixed(1)}`);
      }
      setPoints(next.join(" "));
    };

    draw();
    const timer = setInterval(draw, 400);
    return () => clearInterval(timer);
  }, []);

  return points;
}

export default function LiveInstrumentCard() {
  const points = useSeismographPoints();

  return (
    <section
      aria-labelledby="liveTitle"
      className="rounded-2xl bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="liveTitle"
          className="text-sm sm:text-[15px] font-bold text-[#17212f]"
        >
          Pantauan Instrumen Langsung PVMBG
        </h2>
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#e8f8ef] text-[#0f7d52] text-[11px] font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-[#16a36c]" />
          Live
        </span>
      </div>

      <figure className="relative rounded-xl overflow-hidden border border-slate-200/80 bg-slate-800">
        <img
          src="/img/cctv-kawah.svg"
          alt="Tangkapan CCTV kawah puncak Gunung Raung dengan kepulan asap"
          className="w-full h-36 sm:h-40 object-cover"
        />
        <figcaption className="absolute top-2 left-2 max-w-[55%] px-2 py-1 rounded-md bg-slate-900/70 text-white text-[10px] sm:text-[11px] font-medium leading-tight">
          CCTV Kawah Puncak - Live Feed
        </figcaption>
        <span className="absolute bottom-2 right-2 px-2 py-1 rounded-md bg-slate-900/70 text-white text-[10px] sm:text-[11px] font-medium">
          Online • <span className="hidden sm:inline">10 Des 2026 </span>11:32 WIB
        </span>
      </figure>

      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12px] text-slate-600">
          <span>Seismograf / Helicorder (SCNL: RAU.1A)</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#9a4d09]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#ea7915]" />
            Rekomendasi VAR: Radius 5 km steril
          </span>
        </div>
        <svg
          viewBox="0 0 300 60"
          preserveAspectRatio="none"
          className="w-full h-14 rounded-lg bg-[#f4f6f8]"
          role="img"
          aria-label="Grafik seismograf menunjukkan tremor menerus"
        >
          <polyline
            fill="none"
            stroke="#16a36c"
            strokeWidth="1.5"
            strokeLinejoin="round"
            points={points}
          />
        </svg>
      </div>

      <p className="text-[12px] text-slate-600">
        Amplitudo maks: 18 mm • Status tremor: menerus
      </p>
    </section>
  );
}
