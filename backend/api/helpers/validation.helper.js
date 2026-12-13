const sanitizeHtml = require("sanitize-html");
const { HttpError } = require("./http.error.helper");

const CONTROL_CHARS_MULTILINE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const DISALLOWED_PROTOTYPE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const UNSAFE_URI_SCHEME = /(?:javascript|vbscript)\s*:|data\s*:\s*text\/html/i;
const SAFE_PHONE_REGEX = /^[0-9+\-\s()]{3,30}$/;

const DEFAULT_SKIP_KEYS = new Set(["password", "token", "clientToken"]);
const DEFAULT_MULTILINE_KEYS = new Set(["description"]);

const INDONESIAN_MESSAGES = {
  "object.base": "Body harus berupa objek JSON",
  "object.unknown": "{#label} tidak diperbolehkan",
  "object.missing": "Minimal satu kolom pembaruan harus diisi",
  "object.min": "Minimal {#limit} kolom pembaruan harus diisi",
  "any.required": "{#label} wajib diisi",
  "any.only": "{#label} harus salah satu dari {{#valids}}",
  "any.invalid": "{#label} tidak valid",
  "any.custom": "{#label} tidak valid",
  "string.base": "{#label} harus berupa teks",
  "string.empty": "{#label} wajib diisi",
  "string.min": "{#label} minimal {#limit} karakter",
  "string.max": "{#label} maksimal {#limit} karakter",
  "string.email": "{#label} harus berupa alamat email yang valid",
  "string.uri": "{#label} harus berupa URL yang valid",
  "string.uriCustomScheme": "{#label} harus menggunakan skema URL yang valid",
  "string.pattern.base": "{#label} tidak valid",
  "string.isoDate": "{#label} harus berupa tanggal ISO yang valid",
  "number.base": "{#label} harus berupa angka",
  "number.integer": "{#label} harus berupa bilangan bulat",
  "number.min": "{#label} minimal {#limit}",
  "number.max": "{#label} maksimal {#limit}",
  "boolean.base": "{#label} harus berupa nilai boolean",
  "array.base": "{#label} harus berupa daftar",
  "array.min": "{#label} minimal berisi {#limit} item",
  "array.max": "{#label} maksimal berisi {#limit} item",
  "date.base": "{#label} harus berupa tanggal yang valid",
  "date.format": "{#label} harus berupa tanggal yang valid",
  "date.iso": "{#label} harus berupa tanggal ISO yang valid",
};

function stripControlChars(value, { multiline = false } = {}) {
  const cleaned = String(value ?? "").replace(CONTROL_CHARS_MULTILINE, "");
  return multiline ? cleaned : cleaned.replace(/[\r\n\t]+/g, " ");
}

function cleanText(value, { multiline = false } = {}) {
  if (value === null || value === undefined) return "";
  // Hapus control character sebelum parsing HTML agar tag terpecah (\0) ikut tersaring.
  const withoutControls = stripControlChars(value, { multiline });
  const sanitized = sanitizeHtml(withoutControls, {
    allowedTags: [],
    allowedAttributes: {},
  });
  return stripControlChars(sanitized, { multiline })
    .replace(/&amp;/g, "&")
    .trim();
}

function findUnsafeString(
  value,
  { skipKeys = DEFAULT_SKIP_KEYS } = {},
  currentKey = ""
) {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") {
    if (value.includes("\u0000")) return true;
    if (skipKeys.has(currentKey)) return false;
    return UNSAFE_URI_SCHEME.test(value);
  }
  if (Array.isArray(value)) {
    return value.some((item) => findUnsafeString(item, { skipKeys }, currentKey));
  }
  if (typeof value === "object" && !(value instanceof Date) && !Buffer.isBuffer(value)) {
    for (const [key, entry] of Object.entries(value)) {
      if (DISALLOWED_PROTOTYPE_KEYS.has(key)) continue;
      if (findUnsafeString(entry, { skipKeys }, key)) return true;
    }
  }
  return false;
}

function sanitizeInput(
  value,
  {
    skipKeys = DEFAULT_SKIP_KEYS,
    multilineKeys = DEFAULT_MULTILINE_KEYS,
  } = {},
  currentKey = ""
) {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    if (skipKeys.has(currentKey)) return value;
    return cleanText(value, { multiline: multilineKeys.has(currentKey) });
  }
  if (Array.isArray(value)) {
    return value.map((item) =>
      sanitizeInput(item, { skipKeys, multilineKeys }, currentKey)
    );
  }
  if (typeof value === "object" && !(value instanceof Date) && !Buffer.isBuffer(value)) {
    const out = {};
    for (const [key, entry] of Object.entries(value)) {
      if (DISALLOWED_PROTOTYPE_KEYS.has(key)) continue;
      out[key] = sanitizeInput(entry, { skipKeys, multilineKeys }, key);
    }
    return out;
  }
  return value;
}

function validateBody(
  schema,
  rawBody,
  {
    messages = INDONESIAN_MESSAGES,
    sanitize = true,
    stripUnknown = true,
    skipKeys = DEFAULT_SKIP_KEYS,
    multilineKeys = DEFAULT_MULTILINE_KEYS,
  } = {}
) {
  const candidate = rawBody ?? {};
  if (findUnsafeString(candidate, { skipKeys })) {
    throw new HttpError(400, "Input mengandung format atau skema teks yang tidak aman.");
  }

  const sanitized = sanitize
    ? sanitizeInput(candidate, { skipKeys, multilineKeys })
    : candidate;

  const { value, error } = schema.validate(sanitized, {
    stripUnknown,
    messages,
    errors: { wrap: { label: false } },
  });
  if (error) {
    throw new HttpError(400, error.details[0].message);
  }
  return value;
}

module.exports = {
  SAFE_PHONE_REGEX,
  INDONESIAN_MESSAGES,
  cleanText,
  findUnsafeString,
  sanitizeInput,
  validateBody,
};
