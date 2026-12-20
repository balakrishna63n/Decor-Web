import { Router } from "express";
import crypto from "crypto";
import { config } from "../config/env.js";
import { getDb } from "../lib/mongodb.js";
import { sendError } from "../lib/errors.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate);

async function releaseExpiredLocks(db) {
  await db.collection("slot_locks").deleteMany({
    expiresAt: { $lte: new Date() },
  });
}

// POST /api/v1/slot-locks
router.post("/", async (req, res, next) => {
  try {
    const { decoratorId, eventDate } = req.body || {};
    if (!decoratorId || !eventDate) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Decorator and Event Date are required."
      );
    }

    const db = await getDb();
    await releaseExpiredLocks(db);

    const isBlocked = await db.collection("decorator_availability").findOne({
      decoratorId,
      date: eventDate,
    });
    if (isBlocked) {
      return sendError(
        res,
        409,
        "DATE_BLOCKED",
        "This date is blocked by the decorator and unavailable."
      );
    }

    const [capacityDoc, bookingsCount, activeLocks] = await Promise.all([
      db.collection("decorator_capacity").findOne({ decoratorId }),
      db.collection("bookings").countDocuments({
        decoratorId,
        $or: [{ eventDate }, { date: eventDate }],
      }),
      db
        .collection("slot_locks")
        .find({ decoratorId, eventDate, expiresAt: { $gt: new Date() } })
        .toArray(),
    ]);

    const maxEventsPerDay = capacityDoc?.maxEventsPerDay ?? config.defaultMaxEventsPerDay;

    const ownLock = activeLocks.find((l) => l.customerId === req.user.id);
    if (ownLock) {
      return res.json({
        ok: true,
        lockId: ownLock.lockId,
        expiresAt: ownLock.expiresAt,
      });
    }

    if (bookingsCount + activeLocks.length >= maxEventsPerDay) {
      return sendError(
        res,
        409,
        "SLOT_FULL",
        "This slot is currently locked or fully booked. Please choose another date."
      );
    }

    const lockId = `LOCK-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const expiresAt = new Date(Date.now() + config.lockDurationMs);

    await db.collection("slot_locks").insertOne({
      lockId,
      decoratorId,
      eventDate,
      customerId: req.user.id,
      customerEmail: req.user.email,
      createdAt: new Date(),
      expiresAt,
    });

    return res.status(201).json({ ok: true, lockId, expiresAt });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/v1/slot-locks/:lockId
router.delete("/:lockId", async (req, res, next) => {
  try {
    const { lockId } = req.params;
    const db = await getDb();
    const lock = await db.collection("slot_locks").findOne({ lockId });
    if (!lock) {
      return res.json({ ok: true });
    }
    if (req.user.role !== "admin" && lock.customerId && lock.customerId !== req.user.id) {
      return sendError(res, 403, "FORBIDDEN", "Not authorized to release this slot lock.");
    }
    await db.collection("slot_locks").deleteOne({ lockId });
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
