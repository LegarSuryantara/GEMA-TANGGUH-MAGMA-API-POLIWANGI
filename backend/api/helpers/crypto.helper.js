// Enkripsi AES-256-GCM untuk data rahasia di DB (token MAGMA, data pribadi).
// Format hasil: iv.tag.ciphertext (base64url). GCM menolak data yang diubah atau kunci yang salah.
const crypto = require("node:crypto");

const ALGORITHM = "aes-256-gcm";

function encrypt(plaintext, keyHex) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(keyHex, "hex"), iv);
  const data = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}

function decrypt(payload, keyHex) {
  const [iv, tag, data] = String(payload).split(".").map((part) => Buffer.from(part, "base64url"));
  const decipher = crypto.createDecipheriv(ALGORITHM, Buffer.from(keyHex, "hex"), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

module.exports = { encrypt, decrypt };
