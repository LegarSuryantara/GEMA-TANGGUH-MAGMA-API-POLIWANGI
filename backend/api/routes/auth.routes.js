const express = require("express");
const { register, login } = require("../controller/auth.controller");

function createAuthRouter(deps) {
  const router = express.Router();
  router.post("/register", register(deps));
  router.post("/login", login(deps));
  return router;
}

module.exports = { createAuthRouter };
