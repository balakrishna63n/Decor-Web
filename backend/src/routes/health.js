import { Router } from "express";
import { getDb } from "../lib/mongodb.js";

const router = Router();

router.get("/health", async (_req, res) => {
  let dbStatus = "disconnected";
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    dbStatus = "connected";
  } catch {
    dbStatus = "unavailable";
  }

  return res.status(200).json({
    ok: true,
    service: "decor-backend",
    version: "v1",
    database: dbStatus,
    timestamp: new Date().toISOString(),
  });
});

export default router;
