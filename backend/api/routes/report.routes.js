const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { verifyToken, optionalToken, requireVerifiedRelawan } = require("../middleware/auth.middleware");
const { uploadPhoto } = require("../middleware/upload.middleware");
const { list, create, syncBatch, verify, servePhoto } = require("../controller/report.controller");

const REPORT_WINDOW_MS = 60 * 60 * 1000;

function createReportRouter(deps) {
  const router = express.Router();
  const isTest = deps?.config?.env === "test" || process.env.NODE_ENV === "test";
  const reportLimit = rateLimit({
    windowMs: REPORT_WINDOW_MS,
    limit: isTest ? 1000 : 30,
    keyGenerator: (req) => `report:${req.user.id}`,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Terlalu banyak pengiriman laporan. Coba lagi nanti." },
  });

  router.get("/", optionalToken(deps), list(deps));
  router.get("/photo/:filename", servePhoto(deps));
  // Wajib verifyToken SEBELUM uploadPhoto: tidak ada unggah berkas tanpa autentikasi (Bab 7.1).
  router.post("/", verifyToken(deps), reportLimit, uploadPhoto, create(deps));
  router.post("/sync", verifyToken(deps), reportLimit, syncBatch(deps));
  router.patch("/:id/verify", verifyToken(deps), requireVerifiedRelawan(deps), verify(deps));
  return router;
}

module.exports = { createReportRouter };
