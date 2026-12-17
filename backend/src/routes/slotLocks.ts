import { Router, Request, Response } from "express";
import crypto from "crypto";
import { getDb } from "../lib/mongodb";

const router = Router();
const LOCK_DURATION_MS = 10 * 60 * 1000; // 10 minutes

async function releaseExpiredLocks() {
  const db = await getDb();
  await db.collection("slot_locks").deleteMany({
    expiresAt: { $lte: new Date() },
  });
}

// POST /api/slot-locks — Acquire a 10-minute server-side slot lock
router.post("/", async (req: Request, res: Response) => {
  try {
    const { decoratorId, eventDate, customerId, customerEmail } = req.body || {};
    if (!decoratorId || !eventDate) {
      return res.status(400).json({ ok: false, error: "Decorator and Event Date are required." });
    }

    await releaseExpiredLocks();
    const db = await getDb();

    const isBlocked = await db.collection("decorator_availability").findOne({
      decoratorId,
      date: eventDate,
    });
    if (isBlocked) {
      return res.status(409).json({
        ok: false,
        error: "This date is blocked by the decorator and unavailable.",
      });
    }

    const [capacityDoc, bookingsCount, activeLocks] = await Promise.all([
      db.collection("decorator_capacity").findOne({ decoratorId }),
      db.collection("bookings").countDocuments({
        decoratorId,
        id: { $ne: "KL-8492" },
        $or: [{ eventDate }, { date: eventDate }],
      }),
      db
        .collection("slot_locks")
        .find({ decoratorId, eventDate, expiresAt: { $gt: new Date() } })
        .toArray(),
    ]);

    const maxEventsPerDay = capacityDoc?.maxEventsPerDay ?? 2;

    // Reuse existing lock if same customer already holds one
    const ownLock = activeLocks.find(
      (l) =>
        (customerId && l.customerId === customerId) ||
        (customerEmail && l.customerEmail === customerEmail)
    );
    if (ownLock) {
      return res.json({
        ok: true,
        lockId: ownLock.lockId,
        expiresAt: ownLock.expiresAt,
      });
    }

    const otherLocksCount = activeLocks.length;
    if (bookingsCount + otherLocksCount >= maxEventsPerDay) {
      return res.status(409).json({
        ok: false,
        error: "This slot is currently locked or fully booked. Please choose another date.",
      });
    }

    const lockId = `LOCK-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const expiresAt = new Date(Date.now() + LOCK_DURATION_MS);

    await db.collection("slot_locks").insertOne({
      lockId,
      decoratorId,
      eventDate,
      customerId: customerId || "",
      customerEmail: customerEmail || "",
      createdAt: new Date(),
      expiresAt,
    });

    return res.status(201).json({ ok: true, lockId, expiresAt });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to lock slot.",
    });
  }
});

// DELETE /api/slot-locks — Release a slot lock
router.delete("/", async (req: Request, res: Response) => {
  try {
    const { lockId } = req.body || {};
    if (!lockId) return res.json({ ok: true });
    const db = await getDb();
    await db.collection("slot_locks").deleteOne({ lockId });
    return res.json({ ok: true });
  } catch {
    return res.json({ ok: false });
  }
});

export default router;
