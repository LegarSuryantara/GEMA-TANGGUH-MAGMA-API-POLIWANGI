const express = require("express");
const { verifyToken, requireVerifiedRelawan } = require("../middleware/auth.middleware");
const { list, create, update } = require("../controller/logistics.controller");

function createLogisticsRouter(deps) {
  const router = express.Router();
  router.get("/", list(deps));
  router.post("/", verifyToken(deps), requireVerifiedRelawan(deps), create(deps));
  router.patch("/:id", verifyToken(deps), requireVerifiedRelawan(deps), update(deps));
  return router;
}

module.exports = { createLogisticsRouter };
