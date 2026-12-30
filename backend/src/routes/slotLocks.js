import { Router } from "express";
import crypto from "crypto";
import { config } from "../config/env.js";
import { getDb } from "../lib/mongodb.js";
import { sendError } from "../lib/errors.js";
import {
  pruneExpiredLocksForSlot,
  releaseSlotReservation,
  reserveSlotAtomically,
} from "../lib/slots.js";
import { calculateVenueToDecoratorDistanceKm } from "../lib/geo.js";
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
    const { decoratorId, eventDate, city, pincode, venueLat, venueLng } = req.body || {};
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

    const decorator = await db.collection("decorators").findOne({ id: decoratorId });
    if (decorator && (city || pincode || (venueLat !== undefined && venueLng !== undefined))) {
      const parsedLat =
        venueLat !== undefined && venueLat !== "" && !Number.isNaN(Number(venueLat))
          ? Number(venueLat)
          : null;
      const parsedLng =
        venueLng !== undefined && venueLng !== "" && !Number.isNaN(Number(venueLng))
          ? Number(venueLng)
          : null;
      const radiusKm =
        Number(decorator.serviceRadiusKm) > 0
          ? Number(decorator.serviceRadiusKm)
          : config.defaultServiceRadiusKm;
      const distanceKm = calculateVenueToDecoratorDistanceKm(
        {
          city: typeof city === "string" ? city : "",
          pincode: typeof pincode === "string" ? pincode.trim() : "",
          lat: parsedLat,
          lng: parsedLng,
        },
        decorator,
        { fallback: null, matchCityTokens: false }
      );
      if (distanceKm !== null && distanceKm > radiusKm) {
        return sendError(
          res,
          409,
          "OUTSIDE_SERVICE_RADIUS",
          `This venue is outside the decorator's ${radiusKm} km service radius.`
        );
      }
    }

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

    await pruneExpiredLocksForSlot(db, decoratorId, eventDate);

    const [capacityDoc, existingOwnLock] = await Promise.all([
      db.collection("decorator_capacity").findOne({ decoratorId }),
      db
        .collection("slot_locks")
        .findOne({ decoratorId, eventDate, customerId: req.user.id, expiresAt: { $gt: new Date() } }),
    ]);

    const maxEventsPerDay = capacityDoc?.maxEventsPerDay ?? config.defaultMaxEventsPerDay;

    if (existingOwnLock) {
      const counter = await db.collection("slot_counters").findOne({ decoratorId, eventDate });
      const activeCount = counter?.activeCount ?? 1;
      return res.json({
        ok: true,
        lockId: existingOwnLock.lockId,
        expiresAt: existingOwnLock.expiresAt,
        maxEventsPerDay,
        remainingSlots: Math.max(0, maxEventsPerDay - activeCount),
      });
    }

    // BUG-11: Atomically reserve slot via single-document slot_counters update
    const reservation = await reserveSlotAtomically(db, decoratorId, eventDate, maxEventsPerDay);
    if (!reservation.reserved) {
      return sendError(
        res,
        409,
        "SLOT_FULL",
        "This slot is currently locked or fully booked. Please choose another date."
      );
    }

    const lockId = `LOCK-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const expiresAt = new Date(Date.now() + config.lockDurationMs);

    try {
      await db.collection("slot_locks").insertOne({
        lockId,
        decoratorId,
        eventDate,
        customerId: req.user.id,
        customerEmail: req.user.email,
        createdAt: new Date(),
        expiresAt,
      });
    } catch (insertErr) {
      await releaseSlotReservation(db, decoratorId, eventDate);
      throw insertErr;
    }

    return res.status(201).json({
      ok: true,
      lockId,
      expiresAt,
      maxEventsPerDay,
      remainingSlots: reservation.remainingSlots,
    });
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
    const deleted = await db.collection("slot_locks").deleteOne({ lockId });
    if (deleted.deletedCount === 1 && lock.decoratorId && lock.eventDate) {
      await releaseSlotReservation(db, lock.decoratorId, lock.eventDate);
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
