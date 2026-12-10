// Siapa menerima notifikasi untuk satu kejadian MAGMA, dan apa isinya. Fungsi murni (tanpa DB).
//
// - Gunung api (level berubah, letusan): warga di Kawasan Rawan Bencana (KRB) resmi gunung itu,
//   menurut MAGMA my-location saat berlangganan. Tanpa radius buatan.
// - Gempa: jarak dari pusat gempa; berpotensi tsunami (kajian PVMBG) → juga warga di zona tsunami
//   resmi dalam radius tsunami. Gerakan tanah: jarak dari titik laporan.
// Isi pesan menyalin teks resmi (label level, judul MAGMA) dan menyebut jarak apa adanya,
// tidak pernah menafsirkan status bahaya.

const EARTH_RADIUS_KM = 6371;
const SOURCE = "MAGMA Indonesia, PVMBG";
const SOURCE_LINE = "Sumber: MAGMA Indonesia, PVMBG. Bukan kanal peringatan resmi PVMBG.";
const FOLLOW_OFFICIAL = "Ikuti arahan resmi PVMBG dan BPBD setempat.";

const toRadians = (degrees) => (degrees * Math.PI) / 180;

function distanceKm(a, b) {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

// "G. Merapi", "Gunung Merapi", "MERAPI" → "MERAPI"; "Lewotobi Laki-laki" → "LEWOTOBILAKILAKI".
function normalizeVolcanoName(name) {
  return String(name ?? "")
    .toUpperCase()
    .replace(/^\s*(GUNUNG\s+|G\.\s*)/, "")
    .replace(/[^A-Z0-9]/g, "");
}

const eventVolcanoName = (event) => event.payload?.name ?? event.payload?.volcanoName ?? null;

function eventPoint(event) {
  const lat = event.payload?.latitude;
  const lng = event.payload?.longitude;
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

function inKrb(event, subscriptions) {
  const target = normalizeVolcanoName(eventVolcanoName(event));
  if (!target) return [];
  return subscriptions
    .filter((subscription) => normalizeVolcanoName(subscription.volcano_krb) === target)
    .map((subscription) => ({ subscription, distanceKm: null, reason: "krb" }));
}

function nearby(event, subscriptions, pick) {
  const point = eventPoint(event);
  if (!point) return [];
  const recipients = [];
  for (const subscription of subscriptions) {
    const d = distanceKm(point, { lat: subscription.lat, lng: subscription.lng });
    const reason = pick(subscription, d);
    if (reason) recipients.push({ subscription, distanceKm: d, reason });
  }
  return recipients;
}

function selectRecipients(event, subscriptions, radiusKm) {
  switch (event.type) {
    case "LEVEL_CHANGED":
    case "NEW_ERUPTION":
      return inKrb(event, subscriptions);
    case "NEW_EARTHQUAKE":
      return nearby(event, subscriptions, (subscription, d) => {
        if (d <= radiusKm.earthquake) return "distance";
        if (event.tsunami_potential && subscription.in_tsunami_zone && d <= radiusKm.tsunami) return "tsunami";
        return null;
      });
    case "NEW_GROUND_MOVEMENT":
      return nearby(event, subscriptions, (_, d) => (d <= radiusKm.groundMovement ? "distance" : null));
    default:
      return [];
  }
}

const formatKm = (km) => `±${Math.max(1, Math.round(km))} km dari lokasi Anda`;
const formatMagnitude = (magnitude) => (Number.isFinite(magnitude) ? ` M${String(magnitude).replace(".", ",")}` : "");
const sentence = (text) => (text ? (/[.!?]$/.test(text) ? text : `${text}.`) : null);
const joinBody = (...parts) => [...parts.map(sentence).filter(Boolean), SOURCE_LINE].join(" ");

function compose(event, recipient) {
  const volcano = eventVolcanoName(event);
  const krb = `Lokasi Anda berada di Kawasan Rawan Bencana G. ${volcano}`;
  switch (event.type) {
    case "LEVEL_CHANGED":
      return {
        title: event.title,
        body: joinBody(krb, FOLLOW_OFFICIAL),
        urgency: event.level_to > event.level_from ? "high" : "normal",
      };
    case "NEW_ERUPTION": {
      const level = event.payload?.levelLabel;
      return {
        title: `Erupsi G. ${volcano}`,
        body: joinBody(level ? `Tingkat aktivitas resmi: ${level}` : null, krb, FOLLOW_OFFICIAL),
        urgency: "high",
      };
    }
    case "NEW_EARTHQUAKE":
      return {
        title: `Gempa${formatMagnitude(event.payload?.magnitude)} — ${formatKm(recipient.distanceKm)}`,
        body: joinBody(
          event.payload?.title ?? event.title,
          event.tsunami_potential ? "Kajian PVMBG: berpotensi tsunami" : null,
          event.tsunami_potential ? FOLLOW_OFFICIAL : null,
        ),
        urgency: event.tsunami_potential ? "high" : "normal",
      };
    case "NEW_GROUND_MOVEMENT":
      return {
        title: `Laporan gerakan tanah ${formatKm(recipient.distanceKm)}`,
        body: joinBody(event.payload?.title ?? event.title),
        urgency: "normal",
      };
    default:
      return { title: event.title, body: joinBody(), urgency: "normal" };
  }
}

const toIso = (value) => (value ? new Date(value).toISOString() : null);

// issuedAt = waktu dari PVMBG (level: tanggal status berlaku, apa adanya; lainnya: waktu kejadian).
// Tidak diketahui → null, bukan waktu deteksi kita (itu ada di detectedAt).
const issuedAt = (event) =>
  (event.type === "LEVEL_CHANGED" ? event.payload?.levelSince : null) ?? toIso(event.occurred_at);

// → { title, body, urgency, payload } ; payload adalah JSON untuk service worker frontend.
function buildMessage(event, recipient) {
  const { title, body, urgency } = compose(event, recipient);
  return {
    title,
    body,
    urgency,
    payload: {
      title,
      body,
      url: "/",
      type: event.type,
      eventId: event.id,
      source: SOURCE,
      issuedAt: issuedAt(event),
      detectedAt: toIso(event.detected_at),
    },
  };
}

module.exports = { distanceKm, normalizeVolcanoName, selectRecipients, buildMessage, SOURCE_LINE };
