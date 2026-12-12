// Client MAGMA Geohazard API (/api/v2, wajib Bearer token) dan API publik (/api/public, tanpa token).
//
// Mode fixture: membaca api/fixtures/magma/<path>.json, tanpa token dan tanpa kuota.
// Mode live: GET {MAGMA_BASE_URL}{path}. Token ditolak (401/403) → token itu dibuang lewat
// tokens.invalidate(token) lalu dicoba sekali lagi dengan token baru.
//
// Tidak ada pesan, log, atau error yang memuat token atau header Authorization.
const fs = require("node:fs/promises");
const path = require("node:path");
const { MagmaError } = require("./magma.token.service");

const FIXTURE_DIR = path.join(__dirname, "..", "fixtures", "magma");
const REQUEST_TIMEOUT_MS = 10 * 1000;
const DEFAULT_RETRY_AFTER_SECONDS = 60;
// Path MAGMA yang sah: /api/v2/ diikuti huruf, angka, strip, dan garis miring.
const FIXTURE_PATH = /^\/api\/(v2(?:\/[a-z0-9-]+)+)$/;
const PUBLIC_PATH = /^\/api\/(public(?:\/[a-z0-9-]+)+)$/;

function parseRetryAfter(header) {
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : DEFAULT_RETRY_AFTER_SECONDS;
}

async function readFixture(apiPath, pattern = FIXTURE_PATH) {
  const match = pattern.exec(apiPath);
  if (!match) throw new MagmaError(404, "Fixture MAGMA tidak ditemukan.");
  try {
    const text = await fs.readFile(path.join(FIXTURE_DIR, `${match[1].replaceAll("/", "_")}.json`), "utf8");
    return JSON.parse(text);
  } catch {
    throw new MagmaError(404, "Fixture MAGMA tidak ditemukan.");
  }
}

async function readJson(res) {
  if (res.status === 429) {
    throw new MagmaError(429, "Kuota MAGMA habis sementara.", parseRetryAfter(res.headers.get("retry-after")));
  }
  if (!res.ok) throw new MagmaError(502, `MAGMA bermasalah (HTTP ${res.status}).`);
  try {
    return await res.json();
  } catch {
    throw new MagmaError(502, "Respons MAGMA bukan JSON.");
  }
}

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const utcDayKey = (ms) => new Date(ms).toISOString().slice(0, 10);

function secondsUntilNextUtcDay(ms) {
  const nextMidnight = (Math.floor(ms / DAY_MS) + 1) * DAY_MS;
  return Math.max(60, Math.ceil((nextMidnight - ms) / 1000));
}

function createMagmaClient({ config, tokens, fetch = globalThis.fetch, now = Date.now }) {
  const { mode, baseUrl } = config.magma;
  const maxPerMinute = Number(config?.magma?.maxPerMinute) || 50;
  const dailySoftLimit = Number(config?.magma?.dailySoftLimit) || 4000;
  const dailyHardLimit = Number(config?.magma?.dailyHardLimit) || 4800;

  let dailyDay = utcDayKey(now());
  let dailyCalls = 0;
  const minuteCalls = [];

  function pruneQuota(currentNow) {
    const day = utcDayKey(currentNow);
    if (day !== dailyDay) {
      dailyDay = day;
      dailyCalls = 0;
    }
    const cutoff = currentNow - MINUTE_MS;
    while (minuteCalls.length > 0 && minuteCalls[0] <= cutoff) {
      minuteCalls.shift();
    }
  }

  function consumeBudget() {
    const currentNow = now();
    pruneQuota(currentNow);
    if (dailyCalls >= dailyHardLimit) {
      throw new MagmaError(
        429,
        "Batas aman kuota harian MAGMA tercapai.",
        secondsUntilNextUtcDay(currentNow),
      );
    }
    if (minuteCalls.length >= maxPerMinute) {
      const waitSeconds = Math.max(1, Math.ceil((minuteCalls[0] + MINUTE_MS - currentNow) / 1000));
      throw new MagmaError(429, "Batas aman permintaan per menit MAGMA tercapai.", waitSeconds);
    }
    minuteCalls.push(currentNow);
    dailyCalls += 1;
  }

  function getQuotaStats() {
    const currentNow = now();
    pruneQuota(currentNow);
    return {
      day: dailyDay,
      dailyCalls,
      minuteCalls: minuteCalls.length,
      maxPerMinute,
      dailySoftLimit,
      dailyHardLimit,
    };
  }

  async function request(apiPath, token) {
    const headers = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    try {
      return await fetch(`${baseUrl}${apiPath}`, {
        headers,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      // Error asli sengaja tidak dilampirkan (cause) agar tidak ada detail request yang bocor.
      throw new MagmaError(503, "Tidak dapat terhubung ke MAGMA.");
    }
  }

  async function get(apiPath) {
    if (mode === "fixture") return readFixture(apiPath);

    let token = await tokens.getToken();
    consumeBudget();
    let res = await request(apiPath, token);
    if (res.status === 401 || res.status === 403) {
      await tokens.invalidate(token);
      token = await tokens.getToken();
      consumeBudget();
      res = await request(apiPath, token);
      if (res.status === 401 || res.status === 403) {
        throw new MagmaError(502, `MAGMA menolak token (HTTP ${res.status}).`);
      }
    }
    return readJson(res);
  }

  // API publik MAGMA (mis. /api/public/geohazard/my-location): tanpa token, tanpa kuota /api/v2.
  async function getPublic(apiPath, query = {}) {
    if (!PUBLIC_PATH.test(apiPath)) throw new MagmaError(404, "Fixture MAGMA tidak ditemukan.");
    if (mode === "fixture") return readFixture(apiPath, PUBLIC_PATH);
    const search = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString();
    return readJson(await request(search ? `${apiPath}?${search}` : apiPath, null));
  }

  return { get, getPublic, getQuotaStats };
}

module.exports = { createMagmaClient };
