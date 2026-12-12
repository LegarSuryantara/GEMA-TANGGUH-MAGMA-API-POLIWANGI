// Penanganan error terakhir. Detail internal (stack, query SQL) hanya ke log server,
// tidak pernah ke klien.
const multer = require("multer");
const { HttpError } = require("../helpers/http.error.helper");

// Error dari express.json() (body-parser).
const BODY_ERRORS = {
  "entity.parse.failed": [400, "Body JSON tidak valid."],
  "entity.too.large": [413, "Body terlalu besar."],
};

// Express mengenali error handler dari jumlah parameternya (4), jadi `next` wajib ada.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message });
  }
  if (err instanceof multer.MulterError) {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Ukuran foto maksimal 2 MB."
        : "Unggahan berkas tidak valid.";
    return res.status(400).json({ message });
  }
  if (BODY_ERRORS[err.type]) {
    const [status, message] = BODY_ERRORS[err.type];
    return res.status(status).json({ message });
  }
  // Error klien lain dari Express/body-parser (mis. charset tidak didukung → 415).
  if (err.expose && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ message: "Permintaan tidak valid." });
  }
  // Hanya stack (berisi pesan): properti tambahan driver DB (mis. err.sql berisi nilai) tidak dicetak.
  console.error(err instanceof Error ? err.stack : String(err));
  return res.status(500).json({ message: "Terjadi kesalahan pada server." });
}

module.exports = { errorHandler };
