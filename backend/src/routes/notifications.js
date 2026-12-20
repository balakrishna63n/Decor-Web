import { Router } from "express";
import { getDb } from "../lib/mongodb.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate);

// GET /api/v1/notifications
router.get("/", async (req, res, next) => {
  try {
    const db = await getDb();
    const query =
      req.user.role === "admin"
        ? {}
        : {
            $or: [
              { userId: req.user.id },
              { targetRole: req.user.role },
              { targetRole: "all" },
            ],
          };
    const notifications = await db
      .collection("notifications")
      .find(query, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
    return res.json({ ok: true, notifications });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/notifications
router.post("/", async (req, res, next) => {
  try {
    const db = await getDb();
    const doc = {
      ...req.body,
      id: req.body?.id || `NTF-${Date.now().toString(36).toUpperCase()}`,
      createdBy: req.user.id,
      createdAt: req.body?.createdAt || new Date().toISOString(),
    };
    await db.collection("notifications").insertOne({ ...doc });
    return res.status(201).json({ ok: true, notification: doc });
  } catch (err) {
    return next(err);
  }
});

export default router;
