// Validasi & sanitasi unggahan foto laporan lapangan (Ketentuan Teknis Bab 7.1):
// - Wajib dipasang SETELAH verifyToken (tidak boleh ada unggah berkas tanpa autentikasi).
// - Hanya menerima image/jpeg atau image/png, ukuran maksimal 2 MB.
// - Piksel gambar diverifikasi & di-encode ulang memakai sharp (menolak file palsu & menghapus EXIF).
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const multer = require("multer");
const sharp = require("sharp");
const { HttpError } = require("../helpers/http.error.helper");

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png"]);
const SAFE_FILENAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png)$/;

const uploadPhoto = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PHOTO_BYTES,
    files: 1,
    fields: 15,
  },
  fileFilter(req, file, cb) {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new HttpError(400, "Format foto harus JPEG atau PNG."));
    }
    cb(null, true);
  },
}).single("photo");

async function processAndSavePhoto(file, uploadDir) {
  if (!file) return null;
  if (!ALLOWED_MIME.has(file.mimetype)) {
    throw new HttpError(400, "Format foto harus JPEG atau PNG.");
  }
  if (!Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    throw new HttpError(400, "Berkas foto kosong.");
  }
  if (file.buffer.length > MAX_PHOTO_BYTES) {
    throw new HttpError(400, "Ukuran foto maksimal 2 MB.");
  }

  let outputBuffer;
  let ext;
  try {
    const image = sharp(file.buffer, { failOn: "error", limitInputPixels: 25_000_000 });
    const meta = await image.metadata();
    if (meta.format !== "jpeg" && meta.format !== "png") {
      throw new Error("Unsupported image format");
    }
    const pipeline = image.rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true });
    if (meta.format === "png") {
      ext = "png";
      outputBuffer = await pipeline.png({ compressionLevel: 8 }).toBuffer();
    } else {
      ext = "jpg";
      outputBuffer = await pipeline.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, "Berkas bukan gambar JPEG/PNG yang valid.");
  }

  const filename = `${crypto.randomUUID()}.${ext}`;
  const targetDir = path.resolve(uploadDir);
  await fs.mkdir(targetDir, { recursive: true });
  await fs.writeFile(path.join(targetDir, filename), outputBuffer);
  return filename;
}

module.exports = {
  MAX_PHOTO_BYTES,
  SAFE_FILENAME,
  uploadPhoto,
  processAndSavePhoto,
};
