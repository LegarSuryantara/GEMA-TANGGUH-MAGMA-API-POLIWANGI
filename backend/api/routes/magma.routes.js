const express = require("express");
const { hazards } = require("../controller/magma.controller");

// Publik (tanpa login): informasi bahaya bisa dibuka sebelum masuk.
function createMagmaRouter(deps) {
  const router = express.Router();
  router.get("/hazards", hazards(deps));
  return router;
}

module.exports = { createMagmaRouter };
