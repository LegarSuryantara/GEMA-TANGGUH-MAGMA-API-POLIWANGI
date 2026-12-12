const express = require("express");
const { verifyToken, requireRole, requireVerifiedVolunteer } = require("../middleware/auth.middleware");
const { summary } = require("../controller/dasbor.controller");

function createDasborRouter(deps) {
  const router = express.Router();
  router.get("/summary", verifyToken(deps), requireRole("relawan"), requireVerifiedVolunteer(deps), summary(deps));
  return router;
}

module.exports = { createDasborRouter };
