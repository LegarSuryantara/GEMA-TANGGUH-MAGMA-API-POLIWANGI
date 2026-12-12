// HTML untuk marker Leaflet (divIcon), dipakai peta warga & peta relawan.
import { escapeHtml } from "./escapeHtml.js";

// Warna resmi tingkat aktivitas gunung api MAGMA Indonesia (PVMBG):
// Level I (Normal) = Hijau, Level II (Waspada) = Kuning,
// Level III (Siaga) = Oranye, Level IV (Awas) = Merah.
export const VOLCANO_LEVEL_COLORS = Object.freeze({
  1: { fill: "#16a34a", stroke: "#ffffff", ridge: "#dcfce7", ring: "rgba(22,163,74,0.28)" },
  2: { fill: "#eab308", stroke: "#422006", ridge: "#fef9c3", ring: "rgba(234,179,8,0.34)" },
  3: { fill: "#f97316", stroke: "#ffffff", ridge: "#ffedd5", ring: "rgba(249,115,22,0.38)" },
  4: { fill: "#dc2626", stroke: "#ffffff", ridge: "#fee2e2", ring: "rgba(220,38,38,0.42)" },
});

// Ikon gunung api segitiga bergaya peta MAGMA Indonesia (https://magma.esdm.go.id/).
export function volcanoIconHtml(level = 2, active = false) {
  const palette = VOLCANO_LEVEL_COLORS[Number(level)] || VOLCANO_LEVEL_COLORS[2];
  const size = active ? 36 : 26;
  const shadow = active
    ? `filter:drop-shadow(0 3px 6px rgba(15,23,42,0.42));`
    : `filter:drop-shadow(0 1px 3px rgba(15,23,42,0.32));`;

  return `
    <div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;${shadow}">
      <svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M16 4L29 27H3L16 4Z" fill="${palette.fill}" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M16 4L29 27H3L16 4Z" fill="none" stroke="${palette.stroke}" stroke-width="0.9" stroke-linejoin="round" opacity="0.45"/>
        <path d="M12.2 14.5C13.6 15.8 18.4 15.8 19.8 14.5" stroke="${palette.ridge}" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M14.2 10.6C14.8 9.2 17.2 9.2 17.8 10.6" stroke="${palette.ridge}" stroke-width="1.4" stroke-linecap="round"/>
      </svg>
    </div>
  `;
}

// Penanda kejadian non-gunung (Gempa Bumi, Tsunami, Gerakan Tanah) memakai ikon SVG khas.
export function hazardEventIconHtml(kind = "gempa", active = false) {
  const size = active ? 36 : 28;
  const shadow = active
    ? "box-shadow:0 4px 10px rgba(15,23,42,0.42);"
    : "box-shadow:0 2px 6px rgba(15,23,42,0.3);";

  if (kind === "tsunami") {
    return `
      <div style="width:${size}px;height:${size}px;border-radius:999px;background:#0284c7;border:2.5px solid #ffffff;color:#ffffff;display:flex;align-items:center;justify-content:center;${shadow}">
        <svg width="${Math.round(size * 0.62)}" height="${Math.round(size * 0.62)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M2 16c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0c1.5-1.5 3-2 5-1.5"/>
          <path d="M2 20c2.5-2 5-2 7.5 0s5 2 7.5 0c1.5-1.2 3-1.6 5-1.2"/>
          <path d="M4 12c2-4 6-7 10-7 2.8 0 4.5 1.8 4 3.8-.5 1.8-2.8 2.2-4 1.2-1-.8-.8-2.2.2-2.6"/>
        </svg>
      </div>
    `;
  }

  if (kind === "longsor") {
    return `
      <div style="width:${size}px;height:${size}px;border-radius:999px;background:#b45309;border:2.5px solid #ffffff;color:#ffffff;display:flex;align-items:center;justify-content:center;${shadow}">
        <svg width="${Math.round(size * 0.62)}" height="${Math.round(size * 0.62)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 19h18L6 5v14z" fill="rgba(255,255,255,0.2)"/>
          <circle cx="14.5" cy="7.5" r="1.5" fill="currentColor"/>
          <circle cx="18" cy="11.5" r="1.3" fill="currentColor"/>
          <path d="M13 11l3.5 3.5"/>
        </svg>
      </div>
    `;
  }

  // Default: gempa (gelombang seismograf)
  return `
    <div style="width:${size}px;height:${size}px;border-radius:999px;background:#d97706;border:2.5px solid #ffffff;color:#ffffff;display:flex;align-items:center;justify-content:center;${shadow}">
      <svg width="${Math.round(size * 0.64)}" height="${Math.round(size * 0.64)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M2 12h3.5l2.2-6 3.6 12 3-9 2.2 3H22"/>
      </svg>
    </div>
  `;
}

export function balaiPinHtml(name, occupied, capacity) {
  return `
    <div style="display:flex;align-items:center;gap:6px;transform:translate(-14px,-26px);">
      <div style="width:28px;height:28px;border-radius:999px 999px 999px 0;transform:rotate(-45deg);background:#169b65;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(15,23,42,0.25);border:2px solid #fff;flex-shrink:0;">
        <svg style="transform:rotate(45deg);" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 10.5L12 3l9 7.5"/><path d="M5 10v10h14V10"/>
        </svg>
      </div>
      <div class="map-label-clean">${escapeHtml(name)}<br/><span style="font-weight:500;font-size:10.5px;color:#475569;">(Kapasitas: ${occupied}/${capacity})</span></div>
    </div>
  `;
}

export function shelterPinHtml(shelter, primary) {
  if (primary) {
    return `
      <div style="display:flex;align-items:center;gap:5px;transform:translate(-12px,-24px);">
        <div style="width:26px;height:26px;border-radius:999px 999px 999px 0;transform:rotate(-45deg);background:#169b65;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.22);flex-shrink:0;">
          <svg style="transform:rotate(45deg);" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 10v10h14V10"/></svg>
        </div>
        <div class="map-label-clean">${escapeHtml(shelter.name)}<br/><span style="font-weight:500;font-size:10px;color:#475569;">(Kapasitas: ${shelter.occupied}/${shelter.capacity})</span></div>
      </div>
    `;
  }

  return `
    <div style="display:flex;align-items:center;gap:5px;transform:translate(-6px,-8px);">
      <span style="width:10px;height:10px;border-radius:999px;background:#169b65;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.25);flex-shrink:0;"></span>
      <div class="map-label-clean">${escapeHtml(shelter.name)}</div>
    </div>
  `;
}

export function reportPinHtml() {
  return `
    <div style="width:22px;height:22px;border-radius:999px;background:#f97316;border:2px solid #fff;color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.25);">!</div>
  `;
}

export function windArrowHtml() {
  return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(140deg);opacity:0.8;"><line x1="4" y1="12" x2="20" y2="12"/><polyline points="14 6 20 12 14 18"/></svg>`;
}

export function windLabelHtml() {
  return `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="#334155" style="transform:rotate(225deg);margin-bottom:2px;"><polygon points="12,2 19,21 12,17 5,21"/></svg>
      <div class="map-label-clean" style="text-align:center;">Arah Angin:<br/>Ke Barat Daya (SW)</div>
    </div>
  `;
}

export function plumeLabelHtml() {
  return `<div class="map-label-clean" style="transform:translate(-50%,-50%);text-align:center;">Sebaran Abu VONA<br/>(Ke Barat Daya)</div>`;
}
