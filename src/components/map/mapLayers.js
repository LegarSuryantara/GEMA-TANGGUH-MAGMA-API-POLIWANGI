import L from "leaflet";
import { escapeHtml } from "../../lib/escapeHtml.js";
import {
  balaiPinHtml,
  hazardEventIconHtml,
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
// Aturan tampilan layer bahaya:
// - Marker gunung (4 warna resmi MAGMA), gempa, tsunami, & gerakan tanah dirender sesuai tab/data API.
// - Lingkaran tingkatan KRB, sebaran VONA, arah angin, dan titik kumpul HANYA muncul saat gunung berapi meletus.

export function isVolcanoErupting(volcano, latestEruption) {
  if (!volcano) return false;
  if (Number(volcano.level) >= 4) return true;
  if (!latestEruption) return false;
  if (volcano.code && latestEruption.volcanoCode && volcano.code === latestEruption.volcanoCode) {
    return true;
  }
  return Boolean(
    volcano.name &&
      latestEruption.volcanoName &&
      String(volcano.name).toLowerCase() === String(latestEruption.volcanoName).toLowerCase()
  );
}

function buildVolcanoPopup(v, erupting = false) {
  const name = escapeHtml(v.name || "Gunung Api");
  const levelLabel = escapeHtml(v.levelLabel || (v.level ? `Level ${v.level}` : "Status Resmi MAGMA"));
  const elev = v.elevationM ? `<br/>Elevasi: ${v.elevationM} mdpl` : "";
  const region = [v.regency, v.province].filter(Boolean).map(escapeHtml).join(", ");
  const regionLine = region ? `<br/>Wilayah: ${region}` : "";
  const since = v.levelSince ? `<br/>Berlaku sejak: ${escapeHtml(v.levelSince)}` : "";
  const venLine = erupting ? "<br/><strong>Status VEN: Terdeteksi Erupsi Terbaru</strong>" : "";
  return `<strong>Gunung ${name}</strong><br/>Status: <strong>${levelLabel}</strong>${venLine}${elev}${regionLine}${since}<br/><small>Sumber: MAGMA Indonesia, PVMBG</small>`;
}

// Merender seluruh koordinat gunung api dari API MAGMA memakai ikon gunung berwarna sesuai level.
export function drawVolcanoMarkers(
  group,
  { volcanoes = [], raungStatus = null, selectedCode = null, latestEruption = null, onSelectVolcano } = {}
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
    const erupting = isVolcanoErupting(v, latestEruption);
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
    }).bindPopup(buildVolcanoPopup(v, erupting));

    if (typeof onSelectVolcano === "function" && v.code) {
      marker.on("click", () => onSelectVolcano(v.code));
    }

    marker.addTo(group);
  });
}

// Merender seluruh titik kejadian non-gunung (Gempa Bumi, Tsunami, atau Gerakan Tanah).
export function drawHazardEventMarkers(
  group,
  kind,
  items = [],
  { selectedId = null, onSelectEvent } = {}
) {
  if (!Array.isArray(items) || items.length === 0) return;
  items.forEach((item, index) => {
    const lat = Number(item?.latitude);
    const lng = Number(item?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const active = selectedId ? item.id === selectedId : index === 0;
    const size = active ? 36 : 28;
    const anchor = size / 2;

    const title = escapeHtml(item.title || item.location || "Kejadian Bencana");
    const extra =
      kind === "longsor"
        ? escapeHtml([item.district, item.regency, item.province].filter(Boolean).join(", "))
        : item.magnitude
          ? `M ${escapeHtml(item.magnitude)}${item.depthKm ? ` • Kedalaman ${escapeHtml(item.depthKm)} km` : ""}`
          : "";

    const marker = L.marker([lat, lng], {
      zIndexOffset: active ? 650 : 200,
      icon: L.divIcon({
        html: hazardEventIconHtml(kind, active),
        className: "",
        iconSize: [size, size],
        iconAnchor: [anchor, anchor],
      }),
    }).bindPopup(
      `<strong>${title}</strong>${extra ? `<br/><span>${extra}</span>` : ""}<br/><small>Sumber: MAGMA Indonesia, PVMBG</small>`
    );

    if (typeof onSelectEvent === "function" && item.id) {
      marker.on("click", () => onSelectEvent(item.id));
    }

    marker.addTo(group);
  });
}

// Menggeser geometri relatif dari Raung ke gunung lain yang sedang meletus.
function shiftCoord([lat, lng], targetLat, targetLng) {
  return [lat - RAUNG.center[0] + targetLat, lng - RAUNG.center[1] + targetLng];
}

// Lingkaran tingkatan KRB (hanya dipanggil saat gunung meletus).
export function drawKrbCircles(group, center = RAUNG.center) {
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
}

// Sebaran abu VONA + arah angin (hanya dipanggil saat gunung meletus).
export function drawVonaPlume(group, center = RAUNG.center) {
  const [tLat, tLng] = center;
  const shiftList = (coords) => coords.map((pt) => shiftCoord(pt, tLat, tLng));

  L.polygon(shiftList(VONA_PLUME), {
    color: "#94a3b8",
    weight: 1,
    opacity: 0.35,
    fillColor: "#94a3b8",
    fillOpacity: 0.28,
  }).addTo(group);

  L.polygon(shiftList(VONA_CORE), {
    color: "transparent",
    fillColor: "#d97706",
    fillOpacity: 0.14,
  }).addTo(group);

  shiftList(WIND_ARROWS).forEach((pos) => {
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

  L.marker(shiftCoord(WIND_LABEL_POS, tLat, tLng), {
    interactive: false,
    icon: L.divIcon({ html: windLabelHtml(), className: "", iconSize: [0, 0] }),
  }).addTo(group);

  L.marker(shiftCoord(PLUME_LABEL_POS, tLat, tLng), {
    interactive: false,
    icon: L.divIcon({ html: plumeLabelHtml(), className: "", iconSize: [0, 0] }),
  }).addTo(group);
}

// Isi layer peta Beranda Warga.
export function renderWargaLayers(
  group,
  {
    hazardKind = "gunung",
    layers = {},
    shelters = [],
    reports = [],
    volcanoes = [],
    hazardItems = [],
    raungStatus = null,
    selectedVolcano = null,
    selectedEventId = null,
    latestEruption = null,
    onSelectVolcano,
    onSelectEvent,
  } = {}
) {
  group.clearLayers();

  const selectedCode =
    selectedVolcano?.kind === "gunung" ? selectedVolcano.code : raungStatus?.code || "RAU";
  const activeVolcano =
    volcanoes.find((v) => v.code === selectedCode) ||
    raungStatus ||
    volcanoes[0] ||
    null;

  const erupting =
    hazardKind === "gunung" && isVolcanoErupting(activeVolcano, latestEruption);

  const eruptionCenter =
    activeVolcano &&
    Number.isFinite(Number(activeVolcano.latitude)) &&
    Number.isFinite(Number(activeVolcano.longitude))
      ? [Number(activeVolcano.latitude), Number(activeVolcano.longitude)]
      : RAUNG.center;

  // Lingkaran KRB, sebaran VONA, arah angin, dan titik kumpul hanya muncul saat gunung meletus.
  if (erupting) {
    if (layers.krb) drawKrbCircles(group, eruptionCenter);
    if (layers.vona) drawVonaPlume(group, eruptionCenter);
    if (layers.jalur) {
      const primary = shelters[0];
      const route = primary ? [...EVACUATION_ROUTE, primary.pos] : EVACUATION_ROUTE;
      L.polyline(route, {
        color: "#169b65",
        weight: 4,
        opacity: 0.95,
        lineCap: "round",
      }).addTo(group);

      shelters.forEach((shelter, idx) => {
        const name = escapeHtml(shelter.name);
        L.marker(shelter.pos, {
          icon: L.divIcon({
            html:
              idx === 0
                ? balaiPinHtml(shelter.name, shelter.occupied, shelter.capacity)
                : shelterPinHtml(shelter, false),
            className: "",
            iconSize: [0, 0],
          }),
        })
          .bindPopup(
            `<strong>${name}</strong><br/>Kapasitas: ${shelter.occupied}/${shelter.capacity} jiwa<br/>Titik Kumpul Aman`
          )
          .addTo(group);
      });
    }
  }

  // Marker kategori aktif dari API MAGMA:
  if (hazardKind === "gunung" || hazardKind === "hoaks") {
    if (layers.krb) {
      drawVolcanoMarkers(group, {
        volcanoes,
        raungStatus,
        selectedCode,
        latestEruption,
        onSelectVolcano,
      });
    }
  } else {
    drawHazardEventMarkers(group, hazardKind, hazardItems, {
      selectedId: selectedEventId,
      onSelectEvent,
    });
  }

  // Laporan hambatan warga terverifikasi (layer komunitas terpisah).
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
  { shelters = [], volcanoes = [], raungStatus = null, latestEruption = null } = {}
) {
  group.clearLayers();
  const erupting = isVolcanoErupting(raungStatus, latestEruption);
  if (erupting) {
    const center =
      raungStatus &&
      Number.isFinite(Number(raungStatus.latitude)) &&
      Number.isFinite(Number(raungStatus.longitude))
        ? [Number(raungStatus.latitude), Number(raungStatus.longitude)]
        : RAUNG.center;
    drawKrbCircles(group, center);
    drawVonaPlume(group, center);
  }

  drawVolcanoMarkers(group, {
    volcanoes,
    raungStatus,
    selectedCode: raungStatus?.code || "RAU",
    latestEruption,
  });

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

export { RAUNG };
