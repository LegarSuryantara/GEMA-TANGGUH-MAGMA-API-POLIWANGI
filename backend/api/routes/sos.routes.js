const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { optionalToken, verifyToken, requireVerifiedRelawan } = require("../middleware/auth.middleware");
const { send, mine, updateMine, list, updateStatus } = require("../controller/sos.controller");

const SOS_WINDOW_MS = 15 * 60 * 1000;
const SOS_LIMIT = 30;

function createSosRouter(deps) {
  const router = express.Router();
  const sosLimit = rateLimit({
    windowMs: SOS_WINDOW_MS,
    limit: SOS_LIMIT,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Terlalu banyak permintaan SOS. Hubungi 112 atau Posko Desa." },
  });

  router.post("/", optionalToken(deps), sosLimit, send(deps));
  router.get("/mine", mine(deps));
  router.patch("/mine", updateMine(deps));
  router.get("/", verifyToken(deps), requireVerifiedRelawan(deps), list(deps));
  router.patch("/:id/status", verifyToken(deps), requireVerifiedRelawan(deps), updateStatus(deps));
  return router;
}

module.exports = { createSosRouter };
