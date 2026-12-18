import "dotenv/config";
import express from "express";
import cors from "cors";
import authRouter from "./routes/auth";
import adminGovernanceRouter from "./routes/adminGovernance";
import bookingsRouter from "./routes/bookings";
import categoriesRouter from "./routes/categories";
import decoratorOpsRouter from "./routes/decoratorOps";
import decoratorsRouter from "./routes/decorators";
import packagesRouter from "./routes/packages";
import rfqsRouter from "./routes/rfqs";
import slotLocksRouter from "./routes/slotLocks";
import storeRouter from "./routes/store";
import uploadRouter from "./routes/upload";
import uploadsRouter from "./routes/uploads";

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:3000";

app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    credentials: true,
  })
);
app.use(express.json({ limit: "25mb" }));

app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    console.log(`[API] ${req.method} ${req.originalUrl} ${res.statusCode} (${ms}ms)`);
  });
  next();
});

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "event-backend" });
});

app.use("/api/auth", authRouter);
app.use("/api/admin-governance", adminGovernanceRouter);
app.use("/api/bookings", bookingsRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/decorator-ops", decoratorOpsRouter);
app.use("/api/decorators", decoratorsRouter);
app.use("/api/packages", packagesRouter);
app.use("/api/rfqs", rfqsRouter);
app.use("/api/slot-locks", slotLocksRouter);
app.use("/api/store", storeRouter);
app.use("/api/upload", uploadRouter);
app.use("/api/uploads", uploadsRouter);

app.listen(PORT, () => {
  console.log(`Event backend running on http://localhost:${PORT}`);
});
