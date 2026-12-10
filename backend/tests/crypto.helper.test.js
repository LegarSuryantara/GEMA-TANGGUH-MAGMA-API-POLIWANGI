const { test } = require("node:test");
const assert = require("node:assert/strict");
const { encrypt, decrypt } = require("../api/helpers/crypto.helper");

const KEY = "ab".repeat(32);
const OTHER_KEY = "cd".repeat(32);

test("encrypt then decrypt returns the plaintext", () => {
  assert.equal(decrypt(encrypt("token rahasia ✓", KEY), KEY), "token rahasia ✓");
});

test("encrypt never returns the plaintext and differs per call", () => {
  const a = encrypt("token-rahasia", KEY);
  const b = encrypt("token-rahasia", KEY);
  assert.doesNotMatch(a, /token-rahasia/);
  assert.notEqual(a, b);
  assert.equal(a.split(".").length, 3);
});

test("decrypt rejects a tampered payload", () => {
  const [iv, tag, data] = encrypt("token-rahasia", KEY).split(".");
  const flipped = Buffer.from(data, "base64url");
  flipped[0] ^= 1;
  assert.throws(() => decrypt([iv, tag, flipped.toString("base64url")].join("."), KEY));
});

test("decrypt rejects a wrong key", () => {
  assert.throws(() => decrypt(encrypt("token-rahasia", KEY), OTHER_KEY));
});
