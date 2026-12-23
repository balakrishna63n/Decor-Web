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

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function calculateDistanceKm(venue, decorator) {
  const decLat =
    typeof decorator.lat === "number"
      ? decorator.lat
      : typeof decorator.latitude === "number"
      ? decorator.latitude
      : null;
  const decLng =
    typeof decorator.lng === "number"
      ? decorator.lng
      : typeof decorator.longitude === "number"
      ? decorator.longitude
      : null;

  if (
    venue.lat !== null &&
    venue.lng !== null &&
    decLat !== null &&
    decLng !== null &&
    !Number.isNaN(venue.lat) &&
    !Number.isNaN(venue.lng) &&
    !Number.isNaN(decLat) &&
    !Number.isNaN(decLng)
  ) {
    return haversineKm(venue.lat, venue.lng, decLat, decLng);
  }

  const decPin = typeof decorator.pincode === "string" ? decorator.pincode.trim() : "";
  const decPins = Array.isArray(decorator.pincodes)
    ? decorator.pincodes.map((p) => String(p).trim())
    : [];
  if (venue.pincode && (decPin === venue.pincode || decPins.includes(venue.pincode))) {
    return 2;
  }
  if (
    venue.pincode &&
    venue.pincode.length >= 3 &&
    decPin.length >= 3 &&
    decPin.slice(0, 3) === venue.pincode.slice(0, 3)
  ) {
    return 8;
  }

  const decCity = typeof decorator.city === "string" ? decorator.city.trim().toLowerCase() : "";
  const vCity = typeof venue.city === "string" ? venue.city.trim().toLowerCase() : "";
  if (vCity && decCity && (decCity === vCity || decCity.includes(vCity) || vCity.includes(decCity))) {
    return 12;
  }

  return null;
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
      const distanceKm = calculateDistanceKm(
        {
          city: typeof city === "string" ? city : "",
          pincode: typeof pincode === "string" ? pincode.trim() : "",
          lat: parsedLat,
          lng: parsedLng,
        },
        decorator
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
        maxEventsPerDay,
        remainingSlots: Math.max(0, maxEventsPerDay - (bookingsCount + activeLocks.length)),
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

    return res.status(201).json({
      ok: true,
      lockId,
      expiresAt,
      maxEventsPerDay,
      remainingSlots: Math.max(0, maxEventsPerDay - (bookingsCount + activeLocks.length + 1)),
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
    await db.collection("slot_locks").deleteOne({ lockId });
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
