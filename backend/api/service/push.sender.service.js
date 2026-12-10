// Pengirim Web Push (VAPID) lewat library web-push: gratis, tanpa akun. Pesan dienkripsi untuk
// browser penerima (RFC 8291) dan dikirim ke layanan push bawaan browser.
//
// Error yang dilempar hanya membawa statusCode: alamat push (endpoint) bersifat rahasia per warga
// dan tidak boleh muncul di pesan, log, atau stack.
const defaultWebpush = require("web-push");

const TTL_SECONDS = 24 * 60 * 60;
// Tanpa batas waktu, layanan push yang tidak pernah menjawab menggantung pengiriman selamanya.
const REQUEST_TIMEOUT_MS = 10 * 1000;

class PushError extends Error {
  constructor(statusCode) {
    super(statusCode ? `Pengiriman push gagal (HTTP ${statusCode}).` : "Pengiriman push gagal (jaringan).");
    this.name = "PushError";
    this.statusCode = statusCode;
  }
}

function createPushSender({ config, webpush = defaultWebpush }) {
  const { subject, publicKey, privateKey } = config.push;
  const vapidDetails = { subject, publicKey, privateKey };

  // topic: pesan yang belum terkirim dengan topic sama diganti layanan push (mencegah dobel).
  async function send(subscription, payload, { urgency, topic }) {
    const options = { TTL: TTL_SECONDS, urgency, timeout: REQUEST_TIMEOUT_MS, vapidDetails };
    if (topic) options.topic = topic;
    try {
      await webpush.sendNotification(
        { endpoint: subscription.endpoint, keys: subscription.keys },
        JSON.stringify(payload),
        options,
      );
    } catch (err) {
      const status = Number.isInteger(err?.statusCode) ? err.statusCode : null;
      throw new PushError(status);
    }
  }

  return { send };
}

module.exports = { createPushSender, PushError };
