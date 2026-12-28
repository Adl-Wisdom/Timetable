import express from "express";
import cors from "cors";
import { env } from "./config/env";
import { prisma } from "./config/prisma";
import apiRoutes from "./routes";
import { createRequestId, logError, logInfo, redact } from "./utils/logger";
import path from "path";

const app = express();

// Hide Express fingerprint header
app.disable("x-powered-by");

// Trust reverse proxy headers (e.g. Dokploy / Traefik) for accurate req.ip
if (env.trustProxy > 0) {
  app.set("trust proxy", env.trustProxy);
}

// This API is consumed by SPAs that expect JSON bodies.
// Express' default ETag/conditional GET can produce 304 responses with no body,
// which breaks axios/react-query flows (e.g. debug console listing endpoints).
app.set("etag", false);

// Security headers
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  next();
});

// Request ID + request/response logging
app.use((req, res, next) => {
  const requestId = createRequestId();
  const startedAt = Date.now();

  (req as any).requestId = requestId;
  res.setHeader("x-request-id", requestId);

  logInfo("HTTP", "request", {
    requestId,
    method: req.method,
    path: req.path,
    query: req.query,
    origin: req.headers.origin,
    userAgent: req.headers["user-agent"],
  });

  res.on("finish", () => {
    const ms = Date.now() - startedAt;
    logInfo("HTTP", "response", {
      requestId,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      ms,
      userId: (req as any).user?.id,
      role: (req as any).user?.role,
    });
  });

  next();
});

const devDefaultOrigins = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:3002",
  "http://localhost:3003",
];

const allowedOrigins = new Set([
  ...env.corsAllowedOrigins,
  ...(env.isProduction ? [] : devDefaultOrigins),
]);

// CORS Configuration
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser clients (no Origin header: curl, server-to-server, healthchecks)
      if (!origin) return callback(null, true);

      const normalized = origin.trim().replace(/\/+$/, "");

      // In dev, Next.js may hop ports (3003, 3004, ...) if ports are busy.
      if (!env.isProduction) {
        if (/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(normalized)) {
          return callback(null, true);
        }
      }

      if (allowedOrigins.has(normalized)) return callback(null, true);

      const corsError = new Error(`CORS_NOT_ALLOWED:${normalized}`);
      (corsError as any).statusCode = 403;
      (corsError as any).code = "CORS_NOT_ALLOWED";
      return callback(corsError);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Api-Key"],
  }),
);

app.use(
  express.json({
    limit: "1mb",
    // Capture raw body for webhook signature verification.
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.status(200).json({
      success: true,
      message: "OK",
      status: "ok",
      database: "connected",
      uptime: Math.floor(process.uptime()),
    });
  } catch (err) {
    logError("Health", "database check failed", err);
    return res.status(503).json({
      success: false,
      message: "Service unavailable",
      status: "degraded",
      database: "disconnected",
    });
  }
});

// Static uploads (e.g. receptionist avatar models)
app.use(
  "/uploads",
  express.static(path.resolve(process.cwd(), "uploads"), {
    fallthrough: true,
  }),
);

app.use("/api", apiRoutes);

// Global Error Handler
app.use(
  (
    err: any,
    req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    const requestId = (req as any).requestId;

    if (err?.code === "CORS_NOT_ALLOWED") {
      return res.status(403).json({
        success: false,
        message: "Origin not allowed by CORS policy",
      });
    }

    if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
      return res.status(400).json({
        success: false,
        message: "Invalid JSON payload",
      });
    }

    logError("HTTP", "unhandled error", {
      requestId,
      message: err?.message,
      stack: err?.stack,
      name: err?.name,
      code: err?.code,
      path: req.path,
      method: req.method,
      query: req.query,
      params: req.params,
      body: redact(req.body),
      userId: (req as any).user?.id,
      headers: redact({
        origin: req.headers.origin,
        authorization: req.headers.authorization,
        cookie: req.headers.cookie,
        "x-api-key": req.headers["x-api-key"],
      }),
    });

    res.status(500).json({
      success: false,
      message: "Critical server error",
      error: !env.isProduction ? err.message : undefined,
    });
  },
);

export default app;
