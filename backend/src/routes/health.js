import { Router } from "express";
import { getDb } from "../lib/mongodb.js";

const router = Router();

router.get("/health", async (_req, res) => {
  let dbStatus = "disconnected";
  let dbError = null;
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    dbStatus = "connected";
  } catch (err) {
    dbStatus = "unavailable";
    dbError = err?.message || "Unknown database error";
    console.error("[HEALTH] MongoDB connection failed:", dbError);
  }

  return res.status(200).json({
    ok: true,
    service: "decor-backend",
    version: "v1",
    database: dbStatus,
    ...(dbError ? { databaseError: dbError } : {}),
    timestamp: new Date().toISOString(),
  });
});

export default router;
