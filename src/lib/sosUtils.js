// Utilitas parsing & format jumlah orang dan teks patokan untuk Tombol SOS Keluarga.

export function parseSosHeadcount(peopleText) {
  const raw = String(peopleText ?? "").trim();
  if (!raw) return 1;
  const matches = raw.match(/\d+/g);
  if (!matches || matches.length === 0) return 1;
  const sum = matches.reduce((total, token) => total + Number(token), 0);
  return Number.isFinite(sum) && sum > 0 ? Math.min(sum, 500) : 1;
}

export function formatSosPeople(peopleText) {
  const raw = String(peopleText ?? "").trim();
  if (!raw) return "";
  const simpleMatch = /^(\d+)\s*(orang|anggota|jiwa)?$/i.exec(raw);
  if (simpleMatch) {
    return `${Number(simpleMatch[1])} orang`;
  }
  const headcount = parseSosHeadcount(raw);
  return `${headcount} orang (${raw})`;
}
