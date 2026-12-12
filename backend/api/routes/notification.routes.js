const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { verifyToken } = require("../middleware/auth.middleware");
const { subscribe, unsubscribe, publicKey } = require("../controller/notification.controller");

const SUBSCRIBE_WINDOW_MS = 60 * 60 * 1000;
const SUBSCRIBE_LIMIT = 10;

// deps: { config, db, magmaClient }
function createNotificationRouter(deps) {
  const router = express.Router();
  const zoneCache = new Map();
  // Per pengguna (setelah login): melindungi MAGMA my-location dari permintaan berulang.
  const subscribeLimit = rateLimit({
    windowMs: SUBSCRIBE_WINDOW_MS,
    limit: SUBSCRIBE_LIMIT,
    keyGenerator: (req) => `user:${req.user.id}`,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Terlalu banyak permintaan. Coba lagi nanti." },
  });

  router.get("/public-key", publicKey(deps));
  router.post("/subscribe", verifyToken(deps), subscribeLimit, subscribe({ ...deps, zoneCache }));
  router.delete("/subscribe", verifyToken(deps), unsubscribe(deps));
  return router;
}

module.exports = { createNotificationRouter };
