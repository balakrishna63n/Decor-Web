import { Router } from "express";
import crypto from "crypto";
import { getDb } from "../lib/mongodb.js";
import { sendError } from "../lib/errors.js";
import { notificationCreateSchema, parseBody } from "../lib/validators.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

// Server-side helper for trusted system notifications (e.g., booking created).
export async function createServerNotification(db, payload) {
  const doc = {
    id: `NTF-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
    title: payload.title || "",
    message: payload.message || "",
    type: payload.type || "system",
    userId: payload.userId || "",
    targetRole: payload.targetRole || "",
    bookingId: payload.bookingId || "",
    decoratorId: payload.decoratorId || "",
    decoratorName: payload.decoratorName || "",
    customerName: payload.customerName || "",
    customerPhone: payload.customerPhone || "",
    eventDate: payload.eventDate || "",
    venue: payload.venue || "",
    read: false,
    createdBy: payload.createdBy || "system",
    createdAt: new Date().toISOString(),
  };
  await db.collection("notifications").insertOne({ ...doc });
  return doc;
}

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

// POST /api/v1/notifications — Admin only (BUG-06)
router.post("/", async (req, res, next) => {
  try {
    if (req.user.role !== "admin") {
      return sendError(
        res,
        403,
        "FORBIDDEN",
        "Only administrators can create notifications directly."
      );
    }

    const input = parseBody(notificationCreateSchema, req.body);
    if (!input.userId && !input.targetRole) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Either userId or targetRole is required."
      );
    }

    const db = await getDb();
    const doc = await createServerNotification(db, {
      ...input,
      read: false,
      createdBy: req.user.id,
    });
    return res.status(201).json({ ok: true, notification: doc });
  } catch (err) {
    return next(err);
  }
});

export default router;
