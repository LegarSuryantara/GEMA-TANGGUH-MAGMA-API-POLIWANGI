const { test } = require("node:test");
const assert = require("node:assert/strict");
const { HttpError } = require("../api/helpers/http.error.helper");

test("HttpError stores HTTP status and message as an Error instance", () => {
  const err = new HttpError(403, "Akses ditolak.");
  assert.ok(err instanceof Error);
  assert.ok(err instanceof HttpError);
  assert.equal(err.status, 403);
  assert.equal(err.message, "Akses ditolak.");
});
