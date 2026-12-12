const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const sharp = require("sharp");
const { MAX_PHOTO_BYTES, SAFE_FILENAME, processAndSavePhoto } = require("../api/middleware/upload.middleware");

const createdDirs = [];
after(async () => {
  for (const dir of createdDirs) {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("processAndSavePhoto returns null when file is omitted", async () => {
  assert.equal(await processAndSavePhoto(null, os.tmpdir()), null);
});

test("processAndSavePhoto rejects unsupported MIME, empty buffer, oversize file, and fake image bytes", async () => {
  await assert.rejects(
    () => processAndSavePhoto({ mimetype: "application/pdf", buffer: Buffer.from("abc") }, os.tmpdir()),
    (err) => err.status === 400
  );

  await assert.rejects(
    () => processAndSavePhoto({ mimetype: "image/png", buffer: Buffer.alloc(0) }, os.tmpdir()),
    (err) => err.status === 400
  );

  await assert.rejects(
    () => processAndSavePhoto({ mimetype: "image/png", buffer: Buffer.alloc(MAX_PHOTO_BYTES + 1) }, os.tmpdir()),
    (err) => err.status === 400
  );

  await assert.rejects(
    () => processAndSavePhoto({ mimetype: "image/jpeg", buffer: Buffer.from("not-a-real-jpeg") }, os.tmpdir()),
    (err) => err.status === 400
  );
});

test("processAndSavePhoto re-encodes valid PNG/JPEG images to UUID filenames", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "gema-upload-test-"));
  createdDirs.push(dir);

  const pngBuf = await sharp({
    create: { width: 8, height: 8, channels: 3, background: { r: 220, g: 38, b: 38 } },
  })
    .png()
    .toBuffer();

  const filename = await processAndSavePhoto({ mimetype: "image/png", buffer: pngBuf }, dir);
  assert.match(filename, SAFE_FILENAME);
  assert.ok(filename.endsWith(".png"));

  const saved = await fs.stat(path.join(dir, filename));
  assert.ok(saved.size > 0);
});
