// Entry point backend GEMA-TANGGUH.
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const { errorHandler } = require("./api/middleware/error.middleware");
const { createAuthRouter } = require("./api/routes/auth.routes");
const { createMagmaRouter } = require("./api/routes/magma.routes");
const { createNotificationRouter } = require("./api/routes/notification.routes");
const { createShelterRouter } = require("./api/routes/shelter.routes");
const { createResidentRouter } = require("./api/routes/resident.routes");
const { createReportRouter } = require("./api/routes/report.routes");
const { createLogisticsRouter } = require("./api/routes/logistics.routes");
const { createSosRouter } = require("./api/routes/sos.routes");
const { verifyToken, requireVerifiedRelawan } = require("./api/middleware/auth.middleware");
const { summary: dashboardSummary } = require("./api/controller/resident.controller");
const { createMagmaClient } = require("./api/service/magma.client.service");

// config: hasil loadConfig(). db: instance Knex (lihat api/config/database.config.js).
// deps.magmaClient: client MAGMA (default: tanpa token, cukup untuk API publik my-location;
// dibuat saat pertama dipakai, jadi config tanpa bagian magma tetap bisa membuat app).
function createApp(config, db, deps = {}) {
  let defaultClient;
  const magmaClient = deps.magmaClient ?? {
    getPublic: (...args) => (defaultClient ??= createMagmaClient({ config, tokens: null })).getPublic(...args),
  };
  const app = express();
  if (config?.isProduction) {
    // Penting di belakang reverse proxy HTTPS (Railway / Render) agar IP rate-limit akurat.
    app.set("trust proxy", 1);
  }

  app.use(helmet());
  // Hanya origin di APP_CORS_ORIGINS yang boleh memanggil API dari browser.
  app.use(cors({ origin: config?.app?.corsOrigins ?? [] }));
  app.use(express.json({ limit: "100kb" }));

  const depsWithClient = { config, db, magmaClient };
  app.get("/api/health", (req, res) => res.json({ status: "ok" }));
  app.use("/api/auth", createAuthRouter({ config, db }));
  app.use("/api/magma", createMagmaRouter({ config, db }));
  app.use("/api/notifications", createNotificationRouter(depsWithClient));
  app.use("/api/shelters", createShelterRouter({ config, db }));
  app.use("/api/residents", createResidentRouter({ config, db, magmaClient }));
  app.use("/api/reports", createReportRouter({ config, db }));
  app.use("/api/logistics", createLogisticsRouter({ config, db }));
  app.use("/api/sos", createSosRouter({ config, db }));
  app.get(
    "/api/dasbor/summary",
    verifyToken({ config, db }),
    requireVerifiedRelawan({ config }),
    dashboardSummary({ config, db }),
  );

  app.use((req, res) => res.status(404).json({ message: "Not found" }));
  app.use(errorHandler);

  return app;
}

if (require.main === module) {
  require("node:dns").setDefaultResultOrder("ipv4first");
  require("dotenv").config({ path: require("node:path").join(__dirname, ".env"), quiet: true });
  const { loadConfig } = require("./api/config/env.config");
  const { createDb } = require("./api/config/database.config");
  const { createMagmaTokenManager } = require("./api/service/magma.token.service");
  const { createMagmaPoller } = require("./api/service/magma.poller.service");
  const { createPushSender } = require("./api/service/push.sender.service");
  const { createNotificationDispatcher } = require("./api/service/notification.dispatcher.service");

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
  const magmaClient = createMagmaClient({ config, tokens });
  // Notifikasi Web Push hanya berjalan bila kunci VAPID diisi.
  const dispatcher = config.push.enabled
    ? createNotificationDispatcher({ config, db, sender: createPushSender({ config }) })
    : null;
  const poller = createMagmaPoller({
    db,
    client: magmaClient,
    intervalScale: config.magma.pollIntervalScale,
    dailySoftLimit: config.magma.dailySoftLimit,
    staggerMs: 4000,
    onEvents: () => dispatcher?.safeDispatch(),
  });

  const server = createApp(config, db, { magmaClient }).listen(config.app.port, () => {
    console.log(`GEMA-TANGGUH backend berjalan di port ${config.app.port} (${config.env}, MAGMA ${config.magma.mode})`);
    if (config.magma.pollerEnabled) {
      poller.start().catch((err) => console.error("[magma] pemantau gagal dimulai:", err.message));
    } else {
      console.log("[magma] pemantau latar belakang nonaktif (MAGMA_POLLER_ENABLE=0); memakai cache DB.");
    }
    if (dispatcher) dispatcher.start();
    else console.log("Notifikasi Web Push nonaktif (VAPID_* belum diisi).");
  });

  const shutdown = () => {
    poller.stop();
    // Koneksi keep-alive atau kiriman push yang lama bisa menahan penutupan: paksa keluar setelah 10 detik.
    setTimeout(() => process.exit(0), 10 * 1000).unref();
    // Tunggu kiriman notifikasi yang sedang berjalan tercatat sebelum koneksi DB ditutup.
    Promise.resolve(dispatcher?.stop()).finally(() =>
      server.close(() => db.destroy().finally(() => process.exit(0))),
    );
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

module.exports = { createApp };
