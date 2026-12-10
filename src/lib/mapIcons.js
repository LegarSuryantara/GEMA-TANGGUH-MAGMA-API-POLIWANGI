// HTML untuk marker Leaflet (divIcon), dipakai peta warga & peta relawan.

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char]
  );

export function volcanoIconHtml() {
  return `
    <div style="width:36px;height:36px;border-radius:999px;background:rgba(255,255,255,0.22);display:flex;align-items:center;justify-content:center;color:#c9372c;">
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4 20h16l-4.5-10h-7L4 20z" fill="#ef5b4f" fill-opacity="0.25"/>
        <path d="M10.5 10c0-1.8 1.5-2.5 1.5-4"/>
        <path d="M13.5 10c0-1.2 1.8-1.5 2.5-3"/>
        <path d="M8.5 15.5h7"/>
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
