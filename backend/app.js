// Entry point backend GEMA-TANGGUH.
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const { errorHandler } = require("./api/middleware/error.middleware");
const { createAuthRouter } = require("./api/routes/auth.routes");
const { createMagmaRouter } = require("./api/routes/magma.routes");

// config: hasil loadConfig(). db: instance Knex (lihat api/config/database.config.js).
function createApp(config, db) {
  const app = express();

  app.use(helmet());
  // Hanya origin di APP_CORS_ORIGINS yang boleh memanggil API dari browser.
  app.use(cors({ origin: config.app.corsOrigins }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));
  app.use("/api/auth", createAuthRouter({ config, db }));
  app.use("/api/magma", createMagmaRouter({ config, db }));

  app.use((req, res) => res.status(404).json({ message: "Not found" }));
  app.use(errorHandler);

  return app;
}

if (require.main === module) {
  require("dotenv").config({ quiet: true });
  const { loadConfig } = require("./api/config/env.config");
  const { createDb } = require("./api/config/database.config");
  const { createMagmaTokenManager } = require("./api/service/magma.token.service");
  const { createMagmaClient } = require("./api/service/magma.client.service");
  const { createMagmaPoller } = require("./api/service/magma.poller.service");

  let config;
  try {
    config = loadConfig();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  const db = createDb();
  // Pemantau MAGMA berjalan 24 jam di proses ini saja (createApp tidak memulainya, jadi test aman).
  const tokens = createMagmaTokenManager({ config, db });
  const poller = createMagmaPoller({ db, client: createMagmaClient({ config, tokens }) });

  const server = createApp(config, db).listen(config.app.port, () => {
    console.log(`GEMA-TANGGUH backend berjalan di port ${config.app.port} (${config.env}, MAGMA ${config.magma.mode})`);
    poller.start().catch((err) => console.error("[magma] pemantau gagal dimulai:", err.message));
  });

  const shutdown = () => {
    poller.stop();
    // Koneksi keep-alive bisa menahan server.close(): paksa keluar setelah 10 detik.
    setTimeout(() => process.exit(0), 10 * 1000).unref();
    server.close(() => db.destroy().finally(() => process.exit(0)));
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

module.exports = { createApp };
