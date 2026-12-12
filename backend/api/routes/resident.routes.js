const express = require("express");
const { verifyToken, requireVerifiedRelawan } = require("../middleware/auth.middleware");
const { list, create, updateStatus, summary } = require("../controller/resident.controller");

function createResidentRouter(deps) {
  const router = express.Router();
  const guard = [verifyToken(deps), requireVerifiedRelawan(deps)];

  router.get("/summary", ...guard, summary(deps));
  router.get("/", ...guard, list(deps));
  router.post("/", ...guard, create(deps));
  router.patch("/:id/status", ...guard, updateStatus(deps));
  return router;
}

module.exports = { createResidentRouter };
