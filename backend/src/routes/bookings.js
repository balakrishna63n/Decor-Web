import { Router } from "express";
import crypto from "crypto";
import { config } from "../config/env.js";
import { getDb } from "../lib/mongodb.js";
import { escapeRegex, parsePagination, sendError } from "../lib/errors.js";
import { persistDataUrlToUpload } from "../lib/uploads.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate);

// GET /api/v1/bookings
router.get("/", async (req, res, next) => {
  try {
    const db = await getDb();
    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const status = typeof req.query.status === "string" ? req.query.status.trim() : "";
    const customerId = typeof req.query.customerId === "string" ? req.query.customerId.trim() : "";
    const decoratorId =
      typeof req.query.decoratorId === "string" ? req.query.decoratorId.trim() : "";

    const query = {};

    if (req.user.role === "admin") {
      if (customerId) query.customerId = customerId;
      if (decoratorId) query.decoratorId = decoratorId;
    } else if (req.user.role === "decorator") {
      query.decoratorId = req.user.id;
    } else {
      query.$or = [
        { customerId: req.user.id },
        { customerEmail: new RegExp(`^${escapeRegex(req.user.email)}$`, "i") },
      ];
    }

    if (status) {
      query.status = status;
    }

    const [bookings, total] = await Promise.all([
      db
        .collection("bookings")
        .find(query, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .toArray(),
      db.collection("bookings").countDocuments(query),
    ]);

    return res.json({
      ok: true,
      bookings,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/bookings/:bookingId
router.get("/:bookingId", async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    const db = await getDb();
    const booking = await db
      .collection("bookings")
      .findOne({ id: bookingId }, { projection: { _id: 0 } });

    if (!booking) {
      return sendError(res, 404, "NOT_FOUND", "Booking not found.");
    }

    const isOwner =
      req.user.role === "admin" ||
      booking.customerId === req.user.id ||
      booking.decoratorId === req.user.id ||
      (booking.customerEmail &&
        booking.customerEmail.toLowerCase() === req.user.email.toLowerCase());

    if (!isOwner) {
      return sendError(res, 403, "FORBIDDEN", "You do not have access to this booking.");
    }

    return res.json({ ok: true, booking });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/bookings
router.post("/", async (req, res, next) => {
  try {
    const data = req.body?.data || req.body || {};
    const db = await getDb();

    if (data.decoratorId && data.eventDate) {
      await db.collection("slot_locks").deleteMany({ expiresAt: { $lte: new Date() } });

      if (data.lockId) {
        const lock = await db.collection("slot_locks").findOne({ lockId: data.lockId });
        if (!lock || new Date(lock.expiresAt).getTime() <= Date.now()) {
          return sendError(
            res,
            410,
            "LOCK_EXPIRED",
            "Your slot lock has expired. Please re-check availability and lock the slot again."
          );
        }
      }

      if (data.paymentStatus === "Failed" || (data.packageId && data.paymentStatus !== "Paid")) {
        return sendError(
          res,
          402,
          "PAYMENT_FAILED",
          "Advance payment failed or not completed. Booking cannot be confirmed without successful payment."
        );
      }

      const isBlocked = await db.collection("decorator_availability").findOne({
        decoratorId: data.decoratorId,
        date: data.eventDate,
      });
      if (isBlocked) {
        return sendError(
          res,
          409,
          "DATE_BLOCKED",
          "This date is blocked by the decorator and unavailable for booking."
        );
      }

      const [capacityDoc, existingCount] = await Promise.all([
        db.collection("decorator_capacity").findOne({ decoratorId: data.decoratorId }),
        db.collection("bookings").countDocuments({
          decoratorId: data.decoratorId,
          $or: [{ eventDate: data.eventDate }, { date: data.eventDate }],
        }),
      ]);

      const maxEventsPerDay =
        capacityDoc?.maxEventsPerDay ?? config.defaultMaxEventsPerDay;
      if (existingCount >= maxEventsPerDay) {
        return sendError(
          res,
          409,
          "SLOT_FULL",
          "This date is already fully booked for this studio. Please choose another date."
        );
      }
    }

    const bookingId =
      typeof data.id === "string" && data.id.trim()
        ? data.id.trim()
        : `BK-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const bookingDoc = {
      ...data,
      id: bookingId,
      customerId: data.customerId || (req.user.role === "customer" ? req.user.id : ""),
      customerEmail: data.customerEmail || (req.user.role === "customer" ? req.user.email : ""),
      createdAt: data.createdAt || new Date().toISOString(),
    };

    await db.collection("bookings").insertOne({ ...bookingDoc });
    if (data.lockId) {
      await db.collection("slot_locks").deleteOne({ lockId: data.lockId });
    }

    return res.status(201).json({ ok: true, booking: bookingDoc, data: bookingDoc });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/v1/bookings/:bookingId/status
router.put("/:bookingId/status", async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    const { status, workflowStage } = req.body || {};

    if (!status && !workflowStage) {
      return sendError(res, 400, "VALIDATION_ERROR", "Status or workflowStage is required.");
    }

    const db = await getDb();
    const booking = await db.collection("bookings").findOne({ id: bookingId });
    if (!booking) {
      return sendError(res, 404, "NOT_FOUND", "Booking not found.");
    }

    const allowed =
      req.user.role === "admin" ||
      booking.decoratorId === req.user.id ||
      booking.customerId === req.user.id;
    if (!allowed) {
      return sendError(res, 403, "FORBIDDEN", "Not authorized to update this booking.");
    }

    const updates = { updatedAt: new Date().toISOString() };
    if (status) updates.status = status;
    if (workflowStage) updates.workflowStage = workflowStage;

    await db.collection("bookings").updateOne({ id: bookingId }, { $set: updates });
    return res.json({ ok: true, updates });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/bookings/:bookingId/confirm
router.post("/:bookingId/confirm", async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    const payload = req.body || {};
    const db = await getDb();

    const doc = {
      ...payload,
      id: bookingId,
      confirmedBy: req.user.id,
      confirmedAt: new Date().toISOString(),
    };
    await db
      .collection("bookings")
      .updateOne({ id: bookingId }, { $set: doc }, { upsert: true });

    return res.json({ ok: true, booking: doc });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/bookings/:bookingId/check-ins
router.post("/:bookingId/check-ins", async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    if (req.user.role !== "decorator" && req.user.role !== "admin") {
      return sendError(res, 403, "FORBIDDEN", "Only decorators or admins can record GPS check-ins.");
    }

    const db = await getDb();
    const doc = {
      ...req.body,
      id: req.body?.id || `CHK-${Date.now().toString(36).toUpperCase()}`,
      bookingId,
      decoratorId: req.body?.decoratorId || req.user.id,
      createdAt: new Date().toISOString(),
    };
    await db.collection("gps_checkins").insertOne({ ...doc });
    return res.status(201).json({ ok: true, checkin: doc });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/bookings/:bookingId/event-photos
router.post("/:bookingId/event-photos", async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    if (req.user.role !== "decorator" && req.user.role !== "admin") {
      return sendError(res, 403, "FORBIDDEN", "Only decorators or admins can upload event photos.");
    }

    const db = await getDb();
    const rawUrl = req.body?.url || req.body?.imageUrl || req.body?.photo || "";
    const persistedUrl = await persistDataUrlToUpload(rawUrl, "", req.user.id);

    const doc = {
      ...req.body,
      id: req.body?.id || `PHO-${Date.now().toString(36).toUpperCase()}`,
      bookingId,
      decoratorId: req.body?.decoratorId || req.user.id,
      url: persistedUrl || rawUrl,
      createdAt: new Date().toISOString(),
    };
    await db.collection("before_after_photos").insertOne({ ...doc });
    await db.collection("bookings").updateOne(
      { id: bookingId },
      {
        $push: {
          verificationPhotos: {
            id: doc.id,
            url: doc.url,
            label: doc.label || "Setup Photo",
            verified: true,
            createdAt: doc.createdAt,
          },
        },
        $set: { updatedAt: doc.createdAt },
      }
    );
    return res.status(201).json({ ok: true, photo: doc });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/bookings/:bookingId/signoff
router.post("/:bookingId/signoff", async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    const db = await getDb();
    const booking = await db.collection("bookings").findOne({ id: bookingId });
    if (!booking) {
      return sendError(res, 404, "NOT_FOUND", "Booking not found.");
    }

    const allowed =
      req.user.role === "admin" ||
      booking.customerId === req.user.id ||
      booking.decoratorId === req.user.id;
    if (!allowed) {
      return sendError(res, 403, "FORBIDDEN", "Not authorized to sign off this booking.");
    }

    const doc = {
      ...req.body,
      id: req.body?.id || `SIG-${Date.now().toString(36).toUpperCase()}`,
      bookingId,
      decoratorId: req.body?.decoratorId || booking.decoratorId,
      signedBy: req.user.id,
      createdAt: new Date().toISOString(),
    };
    await db.collection("signoffs").insertOne({ ...doc });
    await db
      .collection("bookings")
      .updateOne(
        { id: bookingId },
        {
          $set: {
            status: "Settled",
            settled60: true,
            workflowStage: "Customer Sign-Off",
            updatedAt: new Date().toISOString(),
          },
        }
      );
    return res.status(201).json({ ok: true, signoff: doc });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/bookings/:bookingId/teardown
router.post("/:bookingId/teardown", async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    if (req.user.role !== "decorator" && req.user.role !== "admin") {
      return sendError(res, 403, "FORBIDDEN", "Only decorators or admins can confirm teardown.");
    }

    const db = await getDb();
    const booking = await db.collection("bookings").findOne({ id: bookingId });
    if (!booking) {
      return sendError(res, 404, "NOT_FOUND", "Booking not found.");
    }

    const doc = {
      ...req.body,
      id: req.body?.id || `TDR-${Date.now().toString(36).toUpperCase()}`,
      bookingId,
      decoratorId: req.body?.decoratorId || booking.decoratorId,
      confirmedBy: req.user.id,
      createdAt: new Date().toISOString(),
    };
    await db.collection("teardowns").insertOne({ ...doc });
    await db
      .collection("bookings")
      .updateOne(
        { id: bookingId },
        { $set: { status: "Closed", workflowStage: "Teardown", updatedAt: new Date().toISOString() } }
      );
    return res.status(201).json({ ok: true, teardown: doc });
  } catch (err) {
    return next(err);
  }
});

export default router;
