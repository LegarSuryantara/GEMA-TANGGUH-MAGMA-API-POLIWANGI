// Token Bearer MAGMA: login SEKALI, simpan terenkripsi di DB, pakai ulang sampai expired_at.
//
// Batas MAGMA: 1 login sukses/jam dan 10 login gagal/jam per app_id. Token sendiri berlaku
// sepanjang masa langganan, jadi login ulang hanya perlu bila token ditolak (invalidate)
// atau kedaluwarsa. Jeda login disimpan di DB agar tetap berlaku walau server restart.
//
// Tidak ada pesan, log, atau error yang memuat URL login, app_id, secret_key, atau token.
const { encrypt, decrypt } = require("../helpers/crypto.helper");
const { readTokenState, saveToken, clearTokenIfMatches, setLoginBlockedUntil } = require("../database/magma.token.database");

const MINUTE = 60 * 1000;
// Jeda setelah percobaan login yang sampai ke MAGMA (sukses atau ditolak).
const LOGIN_COOLDOWN_MS = 60 * MINUTE;
// Jeda setelah gangguan sementara (jaringan, 5xx, respons rusak).
const TRANSIENT_COOLDOWN_MS = 5 * MINUTE;
const DEFAULT_RETRY_AFTER_SECONDS = 3600;
// Token dianggap habis 1 menit sebelum expired_at.
const EXPIRY_MARGIN_MS = MINUTE;
const LOGIN_TIMEOUT_MS = 15 * 1000;

class MagmaError extends Error {
  constructor(status, message, retryAfterSeconds) {
    super(message);
    this.name = "MagmaError";
    this.status = status;
    if (retryAfterSeconds !== undefined) this.retryAfterSeconds = retryAfterSeconds;
  }
}

// "2028-04-09 00:00:00" (UTC, format MAGMA) → Date. Bila MAGMA mengirim zona sendiri
// (Z atau +07:00), zona itu yang dipakai. Kosong/tidak valid → null (tanpa batas: token tetap
// dipakai sampai MAGMA menolaknya, lalu invalidate() memicu login ulang).
function parseExpiredAt(value) {
  if (!value) return null;
  const text = String(value).trim().replace(" ", "T");
  const hasZone = /(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(text);
  const date = new Date(hasZone ? text : `${text}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseRetryAfter(header) {
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : DEFAULT_RETRY_AFTER_SECONDS;
}

function createMagmaTokenManager({ config, db, fetch = globalThis.fetch, now = Date.now }) {
  const { mode, baseUrl, appId, secretKey } = config.magma;
  let envToken = config.magma.token || null;
  let memory = null; // { token, tokenEnc, expiresAt: number | null }
  let pending = null; // single-flight: banyak pemanggil serentak → satu baca DB / satu login
  // Token yang pernah ditolak MAGMA tidak pernah diberikan lagi, walau masih terbaca
  // dari DB oleh pembacaan yang sedang berjalan.
  const rejectedTokens = new Set();

  const isUsable = (expiresAt) => expiresAt === null || expiresAt > now() + EXPIRY_MARGIN_MS;
  const blockLogin = (ms) => setLoginBlockedUntil(db, new Date(now() + ms));

  function tryDecrypt(tokenEnc) {
    try {
      return decrypt(tokenEnc, config.dataKey);
    } catch {
      // APP_DATA_KEY berubah atau data rusak: anggap tidak ada token.
      return null;
    }
  }

  async function readStoredToken() {
    const row = await readTokenState(db);
    if (!row?.token_enc) return null;
    const expiresAt = row.expired_at ? row.expired_at.getTime() : null;
    if (!isUsable(expiresAt)) return null;
    const token = tryDecrypt(row.token_enc);
    if (!token || rejectedTokens.has(token)) return null;
    return { token, tokenEnc: row.token_enc, expiresAt };
  }

  async function login() {
    const row = await readTokenState(db);
    const blockedUntil = row?.login_blocked_until ? row.login_blocked_until.getTime() : 0;
    if (blockedUntil > now()) {
      const seconds = Math.ceil((blockedUntil - now()) / 1000);
      throw new MagmaError(429, "Login MAGMA sedang jeda untuk mematuhi batas 1x/jam.", seconds);
    }

    const url =
      `${baseUrl.replace(/\/+$/, "")}/api/login/stakeholder` +
      `?app_id=${encodeURIComponent(appId)}&secret_key=${encodeURIComponent(secretKey)}`;

    // Jeda dicatat SEBELUM login dikirim: bila proses mati di tengah login (mis. restart nodemon),
    // start berikutnya tidak login ulang dan terkena 429 MAGMA. Hasil login menimpa jeda ini.
    await blockLogin(LOGIN_COOLDOWN_MS);

    let res;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(LOGIN_TIMEOUT_MS),
      });
    } catch {
      // Error asli (bisa memuat URL) sengaja tidak diteruskan sebagai cause.
      await blockLogin(TRANSIENT_COOLDOWN_MS);
      throw new MagmaError(503, "Tidak dapat terhubung ke MAGMA.");
    }

    if (res.status === 429) {
      const seconds = parseRetryAfter(res.headers.get("retry-after"));
      await blockLogin(seconds * 1000);
      throw new MagmaError(429, "Login MAGMA dibatasi oleh server MAGMA.", seconds);
    }
    if (res.status === 401 || res.status === 403) {
      await blockLogin(LOGIN_COOLDOWN_MS);
      throw new MagmaError(res.status, `Login MAGMA ditolak (HTTP ${res.status}). Periksa MAGMA_APP_ID/MAGMA_SECRET_KEY.`);
    }
    if (res.status >= 500) {
      await blockLogin(TRANSIENT_COOLDOWN_MS);
      throw new MagmaError(502, `Server MAGMA bermasalah (HTTP ${res.status}).`);
    }
    if (!res.ok) {
      // 4xx lain dihitung MAGMA sebagai login gagal (maks 10/jam): jangan diulang cepat.
      await blockLogin(LOGIN_COOLDOWN_MS);
      throw new MagmaError(502, `Login MAGMA gagal (HTTP ${res.status}).`);
    }

    const body = await res.json().catch(() => null);
    if (!body || typeof body.token !== "string" || !body.token) {
      await blockLogin(TRANSIENT_COOLDOWN_MS);
      throw new MagmaError(502, "Respons login MAGMA tidak berisi token.");
    }

    const expiredAt = parseExpiredAt(body.expired_at);
    const tokenEnc = encrypt(body.token, config.dataKey);
    await saveToken(db, { tokenEnc, expiredAt, obtainedAt: new Date(now()) });
    // Login sukses juga dihitung dalam batas 1x/jam.
    await blockLogin(LOGIN_COOLDOWN_MS);
    memory = { token: body.token, tokenEnc, expiresAt: expiredAt ? expiredAt.getTime() : null };
    return body.token;
  }

  async function getToken() {
    if (mode === "fixture") return "fixture-token";
    if (envToken) return envToken;
    if (memory && isUsable(memory.expiresAt)) return memory.token;

    if (!pending) {
      pending = (async () => {
        const stored = await readStoredToken();
        if (stored) {
          memory = stored;
          return stored.token;
        }
        return login();
      })().finally(() => {
        pending = null;
      });
    }
    return pending;
  }

  // Dipanggil MAGMA client saat /api/v2 menjawab 401/403, dengan token yang DIPAKAI request itu.
  // Hanya token tersebut yang dibuang: 401 yang datang terlambat untuk token lama tidak
  // menghapus token baru. Login berikutnya tetap tunduk pada jeda yang tersimpan.
  async function invalidate(rejectedToken) {
    if (typeof rejectedToken !== "string" || !rejectedToken) {
      throw new TypeError("invalidate(token) membutuhkan token yang ditolak MAGMA.");
    }
    rejectedTokens.add(rejectedToken);
    if (mode === "fixture") return;

    if (envToken === rejectedToken) {
      // MAGMA_TOKEN di .env basi: cukup berhenti memakainya, token di DB tetap.
      envToken = null;
      return;
    }
    if (memory?.token === rejectedToken) {
      const { tokenEnc } = memory;
      memory = null;
      await clearTokenIfMatches(db, tokenEnc);
      return;
    }
    const row = await readTokenState(db);
    if (row?.token_enc && tryDecrypt(row.token_enc) === rejectedToken) {
      await clearTokenIfMatches(db, row.token_enc);
    }
  }

  return { getToken, invalidate };
}

module.exports = { createMagmaTokenManager, MagmaError };
