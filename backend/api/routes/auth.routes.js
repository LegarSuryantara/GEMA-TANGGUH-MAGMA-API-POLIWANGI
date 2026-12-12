const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { verifyToken, requireVerifiedRelawan } = require("../middleware/auth.middleware");
const { register, login, me, pendingVolunteers, verifyVolunteer } = require("../controller/auth.controller");

const AUTH_WINDOW_MS = 15 * 60 * 1000;

function createAuthRouter(deps) {
  const router = express.Router();
  const isTest = deps?.config?.env === "test" || process.env.NODE_ENV === "test";
  const authLimit = rateLimit({
    windowMs: AUTH_WINDOW_MS,
    limit: isTest ? 1000 : 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Terlalu banyak percobaan autentikasi. Coba lagi dalam beberapa menit." },
  });

  router.post("/register", authLimit, register(deps));
  router.post("/login", authLimit, login(deps));
  router.get("/me", verifyToken(deps), me(deps));
  router.get("/volunteers/pending", verifyToken(deps), requireVerifiedRelawan(deps), pendingVolunteers(deps));
  router.patch("/volunteers/:id/verify", verifyToken(deps), requireVerifiedRelawan(deps), verifyVolunteer(deps));
  return router;
}

module.exports = { createAuthRouter };
