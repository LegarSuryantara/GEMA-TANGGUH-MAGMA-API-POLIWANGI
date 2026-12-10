const { test } = require("node:test");
const assert = require("node:assert/strict");
const util = require("node:util");
const { errorHandler } = require("../api/middleware/error.middleware");

function fakeRes() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("an unexpected error logs without the SQL values attached by the driver", () => {
  const err = new Error("ER_DATA_TOO_LONG: Data too long for column 'province' at row 1");
  Object.assign(err, { code: "ER_DATA_TOO_LONG", sql: "insert into x values ('https://push.example.test/rahasia')" });
  const lines = [];
  const original = console.error;
  console.error = (...args) => lines.push(args.map((a) => (typeof a === "string" ? a : util.inspect(a))).join(" "));
  try {
    const res = fakeRes();
    errorHandler(err, {}, res, () => {});
    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.body, { message: "Terjadi kesalahan pada server." });
  } finally {
    console.error = original;
  }

  assert.equal(lines.length, 1);
  assert.match(lines[0], /ER_DATA_TOO_LONG/);
  assert.ok(!lines[0].includes("rahasia"));
});
