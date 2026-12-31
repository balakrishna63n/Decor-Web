import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { config } from "./config/env.js";
import { closeDb } from "./lib/mongodb.js";
import { errorHandler, notFoundHandler, sendError } from "./lib/errors.js";
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from "./lib/jwt.js";

import healthRouter from "./routes/health.js";
import authRouter from "./routes/auth.js";
import usersRouter from "./routes/users.js";
import adminRouter from "./routes/admin.js";
import bookingsRouter from "./routes/bookings.js";
import notificationsRouter from "./routes/notifications.js";
import categoriesRouter from "./routes/categories.js";
import bannersRouter from "./routes/banners.js";
import decoratorsRouter from "./routes/decorators.js";
import packagesRouter from "./routes/packages.js";
import rfqsRouter from "./routes/rfqs.js";
import customersRouter from "./routes/customers.js";
import slotLocksRouter from "./routes/slotLocks.js";
import bootstrapRouter from "./routes/bootstrap.js";
import filesRouter from "./routes/files.js";

const app = express();

// Ensure accurate client IPs behind Render / reverse proxies for rate limiting
if (config.isProduction) {
  app.set("trust proxy", 1);
}

const allowedOrigins = Array.isArray(config.allowedOrigins)
  ? config.allowedOrigins
  : config.frontendOrigin
      .split(",")
      .map((o) => o.trim().replace(/\/+$/, ""))
      .filter((o) => o && o !== "*");

// BUG-10: Security headers (allow cross-origin resource loading so Vercel can render /api/v1/files/* images)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginEmbedderPolicy: false,
  })
);

// BUG-13: Strict explicit origin allowlist (never allow wildcard '*' with credentials: true)
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: `${Math.max(config.maxUploadMb + 10, 25)}mb` }));
app.use(express.urlencoded({ extended: true }));

// BUG-10: CSRF origin protection for cookie-authenticated state-changing requests.
// Preserves Bearer-token mobile clients, explicit mobile client header requests (without untrusted browser Origin),
// auth login/register flows (safe even with stale cookies), body-supplied refreshToken, and payment webhook.
const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const CSRF_EXEMPT_PATHS = new Set([
  "/api/v1/bookings/webhooks/payment",
  "/api/v1/auth/login",
  "/api/v1/auth/login/customer",
  "/api/v1/auth/login/decorator",
  "/api/v1/auth/login/admin",
  "/api/v1/auth/register/customer",
  "/api/v1/auth/register/decorator",
]);
app.use((req, res, next) => {
  if (!STATE_CHANGING_METHODS.has(req.method)) return next();
  if (CSRF_EXEMPT_PATHS.has(req.path)) return next();

  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return next();
  }

  // Body-based refresh token cannot be forged cross-site by browsers
  if (
    req.path === "/api/v1/auth/refresh" &&
    typeof req.body?.refreshToken === "string" &&
    req.body.refreshToken.trim()
  ) {
    return next();
  }

  const hasAuthCookie = Boolean(
    req.cookies?.[ACCESS_COOKIE_NAME] || req.cookies?.[REFRESH_COOKIE_NAME]
  );
  if (!hasAuthCookie) return next();

  const originHeader = req.headers.origin;
  const refererHeader = req.headers.referer;
  let candidateOrigin = "";
  if (typeof originHeader === "string" && originHeader.trim()) {
    candidateOrigin = originHeader.trim().replace(/\/+$/, "");
  } else if (typeof refererHeader === "string" && refererHeader.trim()) {
    try {
      candidateOrigin = new URL(refererHeader).origin.replace(/\/+$/, "");
    } catch {
      candidateOrigin = "";
    }
  }

  if (candidateOrigin && allowedOrigins.includes(candidateOrigin)) {
    return next();
  }

  // Native mobile clients cannot be spoofed cross-origin by browsers (custom headers require CORS preflight).
  // Still block if an untrusted browser Origin/Referer header is present.
  const clientPlatform = String(req.headers["x-client-platform"] || "").trim().toLowerCase();
  if (!candidateOrigin && clientPlatform === "mobile") {
    return next();
  }

  if (config.isProduction || candidateOrigin) {
    return sendError(
      res,
      403,
      "CSRF_ORIGIN_DENIED",
      "Cross-origin state-changing request rejected."
    );
  }
  return next();
});

const createRateLimiter = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, 429, "RATE_LIMITED", message),
  });

const authStrictLimiter = createRateLimiter(
  15 * 60 * 1000,
  15,
  "Too many authentication attempts. Please try again in 15 minutes."
);
const authRefreshLimiter = createRateLimiter(
  15 * 60 * 1000,
  60,
  "Too many token refresh requests. Please slow down."
);
const filesUploadLimiter = createRateLimiter(
  15 * 60 * 1000,
  30,
  "Too many upload requests. Please try again shortly."
);
const apiGeneralLimiter = createRateLimiter(
  15 * 60 * 1000,
  300,
  "Too many requests. Please try again shortly."
);

app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    console.log(`[API] ${req.method} ${req.originalUrl} ${res.statusCode} (${ms}ms)`);
  });
  next();
});

// Health
app.use("/", healthRouter);

// API v1
const v1 = express.Router();
v1.use(apiGeneralLimiter);
v1.use("/auth/login", authStrictLimiter);
v1.use("/auth/register", authStrictLimiter);
v1.use("/auth/refresh", authRefreshLimiter);
v1.use("/auth", authRouter);
v1.use("/users", usersRouter);
v1.use("/admin", adminRouter);
v1.use("/bookings", bookingsRouter);
v1.use("/notifications", notificationsRouter);
v1.use("/categories", categoriesRouter);
v1.use("/banners", bannersRouter);
v1.use("/decorators", decoratorsRouter);
v1.use("/packages", packagesRouter);
v1.use("/rfqs", rfqsRouter);
v1.use("/customers", customersRouter);
v1.use("/slot-locks", slotLocksRouter);
v1.use("/bootstrap", bootstrapRouter);
v1.post("/files", filesUploadLimiter);
v1.use("/files", filesRouter);

app.use("/api/v1", v1);

app.use(notFoundHandler);
app.use(errorHandler);

const server = app.listen(config.port, () => {
  console.log(`Decor backend (ESM v1) running on http://localhost:${config.port}`);
});

async function shutdown() {
  console.log("\nShutting down Decor backend...");
  server.close(async () => {
    await closeDb();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
