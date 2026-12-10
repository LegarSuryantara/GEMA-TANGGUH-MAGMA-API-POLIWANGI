// Entry point backend GEMA-TANGGUH.
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const { errorHandler } = require("./api/middleware/error.middleware");
const { createAuthRouter } = require("./api/routes/auth.routes");

// config: hasil loadConfig(). db: instance Knex (lihat api/config/database.config.js).
function createApp(config, db) {
  const app = express();

  app.use(helmet());
  // Hanya origin di APP_CORS_ORIGINS yang boleh memanggil API dari browser.
  app.use(cors({ origin: config.app.corsOrigins }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));
  app.use("/api/auth", createAuthRouter({ config, db }));

  app.use((req, res) => res.status(404).json({ message: "Not found" }));
  app.use(errorHandler);

  return app;
}

if (require.main === module) {
  require("dotenv").config({ quiet: true });
  const { loadConfig } = require("./api/config/env.config");
  const { createDb } = require("./api/config/database.config");

  let config;
  try {
    config = loadConfig();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  createApp(config, createDb()).listen(config.app.port, () => {
    console.log(`GEMA-TANGGUH backend berjalan di port ${config.app.port} (${config.env}, MAGMA ${config.magma.mode})`);
  });
}

module.exports = { createApp };
