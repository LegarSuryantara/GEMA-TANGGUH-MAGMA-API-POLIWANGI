// Entry point backend GEMA-TANGGUH.
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");

function createApp(config) {
  const app = express();

  app.use(helmet());
  // Hanya origin di APP_CORS_ORIGINS yang boleh memanggil API dari browser.
  app.use(cors({ origin: config.app.corsOrigins }));

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));

  app.use((req, res) => res.status(404).json({ message: "Not found" }));

  return app;
}

if (require.main === module) {
  require("dotenv").config({ quiet: true });
  const { loadConfig } = require("./api/config/env.config");

  let config;
  try {
    config = loadConfig();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  createApp(config).listen(config.app.port, () => {
    console.log(`GEMA-TANGGUH backend berjalan di port ${config.app.port} (${config.env}, MAGMA ${config.magma.mode})`);
  });
}

module.exports = { createApp };
