import { Router, Request, Response } from "express";
import { getDb } from "../lib/mongodb";

const router = Router();

// GET /api/bookings
router.get("/", async (req: Request, res: Response) => {
  const customerEmail = typeof req.query.customerEmail === "string" ? req.query.customerEmail.trim() : "";
  const customerId = typeof req.query.customerId === "string" ? req.query.customerId.trim() : "";
  const decoratorId = typeof req.query.decoratorId === "string" ? req.query.decoratorId.trim() : "";

  try {
    const db = await getDb();
    const query: Record<string, unknown> = { id: { $ne: "KL-8492" } };
    if (customerEmail && customerId) {
      query.$or = [
        { customerEmail: new RegExp(`^${customerEmail}$`, "i") },
        { customerId },
      ];
    } else if (customerEmail) {
      query.customerEmail = new RegExp(`^${customerEmail}$`, "i");
    } else if (customerId) {
      query.customerId = customerId;
    }
    if (decoratorId) {
      query.decoratorId = decoratorId;
    }

    const bookings = await db
      .collection("bookings")
      .find(query, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();

    return res.json({ ok: true, bookings });
  } catch {
    return res.json({ ok: false, fallback: true, bookings: [] });
  }
});

// POST /api/bookings
router.post("/", async (req: Request, res: Response) => {
  const { type, data } = req.body || {};
  try {
    const db = await getDb();
    const col =
      type === "rfq"
        ? "rfqs"
        : type === "notification"
        ? "notifications"
        : "bookings";

    if (col === "bookings" && data?.decoratorId && data?.eventDate) {
      // Release expired locks
      await db.collection("slot_locks").deleteMany({ expiresAt: { $lte: new Date() } });

      if (data.lockId) {
        const lock = await db.collection("slot_locks").findOne({ lockId: data.lockId });
        if (!lock || new Date(lock.expiresAt).getTime() <= Date.now()) {
          return res.status(410).json({
            ok: false,
            error: "Your 10-minute slot lock has expired. Please re-check availability and lock the slot again.",
          });
        }
      }

      if (data.paymentStatus === "Failed") {
        return res.status(402).json({
          ok: false,
          error: "40% advance payment failed. Booking cannot be confirmed without successful payment.",
        });
      }

      const isBlocked = await db.collection("decorator_availability").findOne({
        decoratorId: data.decoratorId,
        date: data.eventDate,
      });
      if (isBlocked) {
        return res.status(409).json({
          ok: false,
          error: "This date is blocked by the decorator and unavailable for booking.",
        });
      }

      const [capacityDoc, existingCount] = await Promise.all([
        db.collection("decorator_capacity").findOne({ decoratorId: data.decoratorId }),
        db.collection("bookings").countDocuments({
          decoratorId: data.decoratorId,
          id: { $ne: "KL-8492" },
          $or: [{ eventDate: data.eventDate }, { date: data.eventDate }],
        }),
      ]);
      const maxEventsPerDay = capacityDoc?.maxEventsPerDay ?? 2;
      if (existingCount >= maxEventsPerDay) {
        return res.status(409).json({
          ok: false,
          error: "This date is already fully booked for this studio. Please choose another date.",
        });
      }
    }

    await db.collection(col).insertOne({ ...data });
    if (col === "bookings" && data?.lockId) {
      await db.collection("slot_locks").deleteOne({ lockId: data.lockId });
    }
    return res.json({ ok: true, data });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

// PATCH /api/bookings
router.patch("/", async (req: Request, res: Response) => {
  const { id, status } = req.body || {};
  try {
    const db = await getDb();
    await db.collection("bookings").updateOne({ id }, { $set: { status } });
    return res.json({ ok: true });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

export default router;
