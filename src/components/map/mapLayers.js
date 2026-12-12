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
  KRB_ZONES,
  PLUME_LABEL_POS,
  RAUNG,
  VONA_CORE,
  VONA_PLUME,
  WIND_ARROWS,
  WIND_LABEL_POS,
} from "../../lib/raungScene.js";

// Basemap peta tetap OpenStreetMap (dipasang oleh `useBasemap`).
// Modul ini hanya mengisi layer overlay: KRB, VONA, jalur, posko, laporan.
// Geometri memakai koordinat geografis [lat, lng], bukan CRS.Simple.

// Zona KRB PVMBG + penanda kawah.
export function drawKrbPolygons(group, { withVolcano = true, raungStatus = null } = {}) {
  const center =
    Number.isFinite(Number(raungStatus?.latitude)) &&
    Number.isFinite(Number(raungStatus?.longitude))
      ? [Number(raungStatus.latitude), Number(raungStatus.longitude)]
      : RAUNG.center;

  KRB_ZONES.forEach((zone) => {
    const circle = L.circle(center, {
      radius: zone.radius,
      color: zone.color,
      weight: zone.weight,
      fillColor: zone.fillColor,
      fillOpacity: zone.fillOpacity,
    });
    if (zone.popup) circle.bindPopup(zone.popup);
    circle.addTo(group);
  });

  if (withVolcano && raungStatus) {
    const volcanoName = escapeHtml(raungStatus.name || "Gunung Raung");
    const statusLine = escapeHtml(raungStatus.levelLabel || "Status Resmi MAGMA");
    const elevation = raungStatus.elevationM ? `<br/>Elevasi: ${raungStatus.elevationM} mdpl` : "";
    const since = raungStatus.levelSince ? `<br/>Berlaku sejak: ${escapeHtml(raungStatus.levelSince)}` : "";
    L.marker(center, {
      icon: L.divIcon({
        html: volcanoIconHtml(),
        className: "",
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      }),
    })
      .bindPopup(
        `<strong>Gunung ${volcanoName}</strong><br/>Status: ${statusLine}${elevation}${since}<br/><small>Sumber: MAGMA Indonesia, PVMBG</small>`
      )
      .addTo(group);
  }
}

// Sebaran abu VONA + arah angin (barat daya).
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
  { layers = {}, shelters = [], reports = [], raungStatus = null, selectedVolcano = null } = {}
) {
  group.clearLayers();

  const showingDifferentTarget =
    selectedVolcano && selectedVolcano.code && selectedVolcano.code !== (raungStatus?.code || "RAU");

  if (layers.krb) {
    drawKrbPolygons(group, { withVolcano: !showingDifferentTarget, raungStatus });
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
export function renderRelawanLayers(group, { shelters = [], raungStatus = null } = {}) {
  group.clearLayers();
  drawKrbPolygons(group, { withVolcano: false, raungStatus });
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
