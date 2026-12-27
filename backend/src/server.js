import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { config } from "./config/env.js";
import { closeDb } from "./lib/mongodb.js";
import { errorHandler, notFoundHandler } from "./lib/errors.js";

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

const allowedOrigins = config.frontendOrigin
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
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
