const { test } = require("node:test");
const assert = require("node:assert/strict");
const { assertTestDatabase } = require("./helpers/test.db");

test("assertTestDatabase refuses a database not ending in _test", () => {
  assert.throws(() => assertTestDatabase("gematangguh"), /_test/);
});

test("assertTestDatabase accepts a _test database", () => {
  assert.doesNotThrow(() => assertTestDatabase("gematangguh_test"));
});
