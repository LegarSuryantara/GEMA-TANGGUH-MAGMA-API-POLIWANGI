import L from "leaflet";
import { escapeHtml } from "../../lib/escapeHtml.js";
import {
  balaiPinHtml,
  plumeLabelHtml,
  reportPinHtml,
  shelterPinHtml,
  volcanoIconHtml,
  windArrowHtml,
  windLabelHtml,
} from "../../lib/mapIcons.js";
import {
  EVACUATION_ROUTE,
  PLUME_LABEL_POS,
  RAUNG,
  VONA_CORE,
  VONA_PLUME,
  WIND_ARROWS,
  WIND_LABEL_POS,
} from "../../lib/raungScene.js";

// Basemap peta tetap OpenStreetMap (dipasang oleh `useBasemap`).
// Modul ini mengisi marker gunung api MAGMA Indonesia (tanpa lingkaran KRB),
// rute evakuasi desa, posko, dan laporan warga terverifikasi.

function buildVolcanoPopup(v) {
  const name = escapeHtml(v.name || "Gunung Api");
  const levelLabel = escapeHtml(v.levelLabel || (v.level ? `Level ${v.level}` : "Status Resmi MAGMA"));
  const elev = v.elevationM ? `<br/>Elevasi: ${v.elevationM} mdpl` : "";
  const region = [v.regency, v.province].filter(Boolean).map(escapeHtml).join(", ");
  const regionLine = region ? `<br/>Wilayah: ${region}` : "";
  const since = v.levelSince ? `<br/>Berlaku sejak: ${escapeHtml(v.levelSince)}` : "";
  return `<strong>Gunung ${name}</strong><br/>Status: <strong>${levelLabel}</strong>${elev}${regionLine}${since}<br/><small>Sumber: MAGMA Indonesia, PVMBG</small>`;
}

// Merender seluruh koordinat gunung api dari API MAGMA memakai ikon gunung berwarna sesuai level.
export function drawVolcanoMarkers(
  group,
  { volcanoes = [], raungStatus = null, selectedCode = null, onSelectVolcano } = {}
) {
  const list =
    Array.isArray(volcanoes) && volcanoes.length > 0
      ? volcanoes
      : raungStatus
        ? [raungStatus]
        : [];

  list.forEach((v) => {
    const lat = Number(v?.latitude);
    const lng = Number(v?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const isActive = Boolean(selectedCode && v.code === selectedCode);
    const size = isActive ? 36 : 26;
    const anchor = size / 2;

    const marker = L.marker([lat, lng], {
      zIndexOffset: isActive ? 600 : 100,
      icon: L.divIcon({
        html: volcanoIconHtml(v.level, isActive),
        className: "",
        iconSize: [size, size],
        iconAnchor: [anchor, anchor],
      }),
    }).bindPopup(buildVolcanoPopup(v));

    if (typeof onSelectVolcano === "function" && v.code) {
      marker.on("click", () => onSelectVolcano(v.code));
    }

    marker.addTo(group);
  });
}

// Sebaran abu VONA + arah angin (hanya ditampilkan bila VONA aktif di data resmi).
export function drawVonaPlume(group) {
  L.polygon(VONA_PLUME, {
    color: "#94a3b8",
    weight: 1,
    opacity: 0.35,
    fillColor: "#94a3b8",
    fillOpacity: 0.28,
  }).addTo(group);

  L.polygon(VONA_CORE, {
    color: "transparent",
    fillColor: "#d97706",
    fillOpacity: 0.14,
  }).addTo(group);

  WIND_ARROWS.forEach((pos) => {
    L.marker(pos, {
      interactive: false,
      icon: L.divIcon({
        html: windArrowHtml(),
        className: "",
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      }),
    }).addTo(group);
  });

  L.marker(WIND_LABEL_POS, {
    interactive: false,
    icon: L.divIcon({ html: windLabelHtml(), className: "", iconSize: [0, 0] }),
  }).addTo(group);

  L.marker(PLUME_LABEL_POS, {
    interactive: false,
    icon: L.divIcon({ html: plumeLabelHtml(), className: "", iconSize: [0, 0] }),
  }).addTo(group);
}

// Isi layer peta Beranda Warga.
export function renderWargaLayers(
  group,
  {
    layers = {},
    shelters = [],
    reports = [],
    volcanoes = [],
    raungStatus = null,
    selectedVolcano = null,
    onSelectVolcano,
  } = {}
) {
  group.clearLayers();

  if (layers.krb) {
    const selectedCode =
      selectedVolcano?.kind === "gunung" ? selectedVolcano.code : raungStatus?.code || "RAU";
    drawVolcanoMarkers(group, { volcanoes, raungStatus, selectedCode, onSelectVolcano });
  }
  if (layers.vona && raungStatus?.hasVona) {
    drawVonaPlume(group);
  }
  if (!layers.jalur) return;

  const primary = shelters[0];
  const route = primary ? [...EVACUATION_ROUTE, primary.pos] : EVACUATION_ROUTE;

  L.polyline(route, {
    color: "#169b65",
    weight: 4,
    opacity: 0.95,
    lineCap: "round",
  }).addTo(group);

  if (primary) {
    const name = escapeHtml(primary.name);
    L.marker(primary.pos, {
      icon: L.divIcon({
        html: balaiPinHtml(primary.name, primary.occupied, primary.capacity),
        className: "",
        iconSize: [0, 0],
      }),
    })
      .bindPopup(
        `<strong>${name}</strong><br/>Kapasitas: ${primary.occupied}/${primary.capacity} jiwa<br/>Titik Kumpul Aman`
      )
      .addTo(group);
  }

  reports
    .filter((report) => report.verified)
    .forEach((report) => {
      L.marker(report.pos, {
        icon: L.divIcon({
          html: reportPinHtml(),
          className: "",
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        }),
      })
        .bindPopup(
          `<strong>Laporan Terverifikasi:</strong> ${escapeHtml(report.type)}<br/>${escapeHtml(report.location)}`
        )
        .addTo(group);
    });
}

// Isi layer peta Dasbor Relawan.
export function renderRelawanLayers(
  group,
  { shelters = [], volcanoes = [], raungStatus = null } = {}
) {
  group.clearLayers();
  drawVolcanoMarkers(group, {
    volcanoes,
    raungStatus,
    selectedCode: raungStatus?.code || "RAU",
  });
  if (raungStatus?.hasVona) drawVonaPlume(group);

  const primary = shelters[0];
  const route = primary ? [...EVACUATION_ROUTE, primary.pos] : EVACUATION_ROUTE;

  L.polyline(route, {
    color: "#169b65",
    weight: 3.5,
    opacity: 0.95,
    lineCap: "round",
  }).addTo(group);

  shelters.forEach((shelter, index) => {
    L.marker(shelter.pos, {
      icon: L.divIcon({
        html: shelterPinHtml(shelter, index === 0),
        className: "",
        iconSize: [0, 0],
      }),
    })
      .bindPopup(
        `<strong>${escapeHtml(shelter.name)}</strong><br/>Terisi: ${shelter.occupied}/${shelter.capacity} • Status: ${escapeHtml(shelter.status)}`
      )
      .addTo(group);
  });
}

// Ekspor alias demi kompatibilitas bila ada impor lama.
export { RAUNG };
