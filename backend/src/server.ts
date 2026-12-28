import app from "./app";
import { env } from "./config/env";
import { prisma } from "./config/prisma";
import { logError, logInfo } from "./utils/logger";

process.on("unhandledRejection", (reason) => {
  logError("Process", "unhandledRejection", { reason });
});

process.on("uncaughtException", (err) => {
  logError("Process", "uncaughtException", err);
});

const server = app.listen(env.port, env.host, () => {
  logInfo("Server", "listening", {
    host: env.host,
    port: env.port,
    nodeEnv: env.nodeEnv,
  });
});

let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;

  logInfo("Server", "shutting down", { signal });

  const forceTimer = setTimeout(() => {
    logError("Server", "forced shutdown after timeout");
    process.exit(1);
  }, 10_000);
  forceTimer.unref();

  server.close(async (closeErr) => {
    if (closeErr) {
      logError("Server", "error closing HTTP server", closeErr);
    }
    try {
      await prisma.$disconnect();
      logInfo("Server", "database disconnected");
      process.exit(closeErr ? 1 : 0);
    } catch (dbErr) {
      logError("Server", "error disconnecting database", dbErr);
      process.exit(1);
    }
  });
}

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});
