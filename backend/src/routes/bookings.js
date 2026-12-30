import { Router } from "express";
import crypto from "crypto";
import { config } from "../config/env.js";
import { getDb } from "../lib/mongodb.js";
import { escapeRegex, parsePagination, sendError } from "../lib/errors.js";
import { getPlatformSettings } from "../lib/settings.js";
import {
  pruneExpiredLocksForSlot,
  releaseSlotReservation,
  reserveSlotAtomically,
} from "../lib/slots.js";
import { persistDataUrlToUpload } from "../lib/uploads.js";
import {
  bookingCheckinSchema,
  bookingEventPhotoSchema,
  bookingSignoffSchema,
  bookingStatusUpdateSchema,
  bookingTeardownSchema,
  parseBody,
} from "../lib/validators.js";
import { createServerNotification } from "./notifications.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

// BUG-20: Canonical booking workflow stages and explicit transition state machine
export const WORKFLOW_STAGES = Object.freeze([
  "Booking Confirmed",
  "Prepare Event",
  "GPS Check-in",
  "Upload Photos",
  "Customer Sign-Off",
  "Remaining 60% Payment Settlement",
  "Teardown",
]);

export const ALLOWED_WORKFLOW_STAGES = new Set(["Pending Payment", ...WORKFLOW_STAGES]);

export const ALLOWED_BOOKING_STATUSES = new Set([
  "Pending Payment",
  "Confirmed",
  "Preparing",
  "Setup In Progress",
  "Photos Uploaded",
  "Signed Off",
  "Pending Settlement",
  "Settled",
  "Completed",
  "Closed",
]);

export const ALLOWED_STAGE_TRANSITIONS = Object.freeze({
  "Pending Payment": [],
  "Booking Confirmed": ["Prepare Event"],
  "Prepare Event": ["GPS Check-in"],
  "GPS Check-in": ["Upload Photos"],
  // Customer Sign-Off must be completed via POST /bookings/:bookingId/signoff by customer/admin
  "Upload Photos": [],
  "Customer Sign-Off": ["Remaining 60% Payment Settlement"],
  "Remaining 60% Payment Settlement": ["Teardown"],
  Teardown: [],
});

function cleanString(value, maxLen = 500) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

// POST /api/v1/bookings/webhooks/payment
// Public webhook scaffold — MUST verify HMAC signature once gateway credentials are configured.
// Fails closed (503) until a payment gateway webhook secret is set in environment variables.
router.post("/webhooks/payment", async (_req, res) => {
  const gatewayConfigured = Boolean(
    process.env.RAZORPAY_WEBHOOK_SECRET || process.env.STRIPE_WEBHOOK_SECRET
  );
  if (!gatewayConfigured) {
    return sendError(
      res,
      503,
      "PAYMENT_GATEWAY_NOT_CONFIGURED",
      "Payment gateway webhook verification is not configured on this server."
    );
  }
  return sendError(
    res,
    501,
    "PAYMENT_WEBHOOK_NOT_IMPLEMENTED",
    "Gateway webhook signature verification handler is awaiting provider integration."
  );
});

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
// Server computes authoritative prices from MongoDB (package or accepted RFQ quote),
// strictly whitelists allowed fields (never spreads req.body), and always creates bookings
// in "Pending Payment" status until verified server-side via the payment gateway.
router.post("/", async (req, res, next) => {
  try {
    const data = req.body?.data || req.body || {};
    const db = await getDb();
    const settings = await getPlatformSettings();
    const advancePct = Number(settings?.advancePct) > 0 ? Number(settings.advancePct) : config.defaultPlatformSettings.advancePct;
    const gstPct = Number.isFinite(Number(settings?.gstPct)) ? Number(settings.gstPct) : config.defaultPlatformSettings.gstPct;

    const packageId = cleanString(data.packageId, 120);
    const rfqId = cleanString(data.rfqId, 120);
    const quoteId = cleanString(data.quoteId, 120);
    const lockId = cleanString(data.lockId, 120);

    let decoratorId = "";
    let decoratorName = "";
    let eventTitle = "";
    let category = "";
    let packageImage = "";
    let eventDate = cleanString(data.eventDate || data.date, 40);
    let venue = cleanString(data.venue, 500);
    let venueName = cleanString(data.venueName, 200);
    let venueAddress = cleanString(data.venueAddress, 300);
    let city = cleanString(data.city, 120);
    let pincode = cleanString(data.pincode, 20);
    let customerId = req.user.role === "customer" ? req.user.id : cleanString(data.customerId, 120);
    let customerEmail =
      req.user.role === "customer" ? req.user.email : cleanString(data.customerEmail, 200);
    let customerName = cleanString(data.customerName, 200) || req.user.name || "";
    let customerPhone = cleanString(data.customerPhone, 30);

    let basePrice = 0;
    let addonsTotal = 0;
    let transportFee = 0;
    let taxAmount = 0;
    let totalAmount = 0;
    let advanceAmount = 0;
    let remainingAmount = 0;
    let resolvedAddons = [];
    let resolvedRfqId = "";
    let resolvedQuoteId = "";
    let resolvedPackageId = "";

    if (packageId) {
      const pkg = await db.collection("packages").findOne({ id: packageId });
      if (!pkg) {
        return sendError(res, 404, "PACKAGE_NOT_FOUND", "Selected package does not exist.");
      }

      decoratorId = String(pkg.decoratorId || "");
      decoratorName = String(pkg.decoratorName || "Verified Studio");
      eventTitle = String(pkg.title || "Event Decoration");
      category = String(pkg.category || "Event");
      packageImage = String(pkg.image || pkg.photos?.[0] || "");
      resolvedPackageId = String(pkg.id);

      if (!eventDate) {
        return sendError(res, 400, "VALIDATION_ERROR", "Event date is required.");
      }

      // Compute add-on prices strictly from the DB package definition (ignore client prices)
      const pkgAddons = Array.isArray(pkg.additionalServices) ? pkg.additionalServices : [];
      const requestedAddons = Array.isArray(data.addons) ? data.addons : [];
      const seenAddonKeys = new Set();

      for (const reqAddon of requestedAddons) {
        const reqId = cleanString(reqAddon?.id, 120);
        const reqName = cleanString(reqAddon?.name || reqAddon?.title, 200).toLowerCase();
        const matched = pkgAddons.find((pa, idx) => {
          const paId = String(pa?.id || `addon-${idx}`);
          const paName = String(pa?.name || pa?.title || "").trim().toLowerCase();
          return (reqId && paId === reqId) || (reqName && paName === reqName);
        });
        if (!matched) continue;
        const uniqueKey = String(matched.id || matched.name || matched.title);
        if (seenAddonKeys.has(uniqueKey)) continue;
        seenAddonKeys.add(uniqueKey);
        const price = Math.max(0, Number(matched.price) || 0);
        resolvedAddons.push({
          id: uniqueKey,
          name: String(matched.name || matched.title || "Add-on"),
          price,
        });
        addonsTotal += price;
      }

      basePrice = Math.max(0, Number(pkg.price) || 0);
      transportFee = Math.max(0, Number(pkg.transportFee) || 0);
      const subtotal = basePrice + addonsTotal + transportFee;
      taxAmount = Math.round((subtotal * gstPct) / 100);
      totalAmount = subtotal + taxAmount;
      advanceAmount = Math.round((totalAmount * advancePct) / 100);
      remainingAmount = totalAmount - advanceAmount;
    } else if (rfqId && quoteId) {
      const [rfq, quote] = await Promise.all([
        db.collection("rfqs").findOne({ id: rfqId }),
        db.collection("bids").findOne({ id: quoteId, rfqId }),
      ]);
      if (!rfq) {
        return sendError(res, 404, "RFQ_NOT_FOUND", "Custom request not found.");
      }
      if (!quote) {
        return sendError(res, 404, "QUOTE_NOT_FOUND", "Quotation not found for this request.");
      }
      if (quote.status !== "Accepted") {
        return sendError(
          res,
          409,
          "QUOTE_NOT_ACCEPTED",
          "Only an accepted quotation can be converted into a booking."
        );
      }
      const isRfqOwner =
        req.user.role === "admin" ||
        rfq.customerId === req.user.id ||
        (rfq.customerEmail && rfq.customerEmail.toLowerCase() === req.user.email.toLowerCase());
      if (!isRfqOwner) {
        return sendError(res, 403, "FORBIDDEN", "Not authorized to book this quotation.");
      }

      decoratorId = String(quote.decoratorId || "");
      decoratorName = String(quote.decoratorName || "Verified Studio");
      eventTitle = `${rfq.eventCategory || rfq.eventType || "Custom"} Decor (RFQ)`;
      category = String(rfq.eventCategory || rfq.eventType || "Custom RFQ");
      eventDate = String(rfq.eventDate || eventDate || "");
      venueName = String(rfq.venueName || venueName || "");
      venueAddress = String(rfq.venueAddress || venueAddress || "");
      city = String(rfq.city || city || "");
      pincode = String(rfq.pincode || pincode || "");
      venue =
        [rfq.venueName, rfq.venueAddress, rfq.city].filter(Boolean).join(", ") || venue;
      customerId = String(rfq.customerId || customerId);
      customerEmail = String(rfq.customerEmail || customerEmail);
      customerName = String(rfq.customerName || customerName);
      customerPhone = String(rfq.customerPhone || customerPhone);
      resolvedRfqId = String(rfq.id);
      resolvedQuoteId = String(quote.id);

      totalAmount = Math.max(0, Number(quote.total) || 0);
      basePrice = totalAmount;
      advanceAmount = Math.round((totalAmount * advancePct) / 100);
      remainingAmount = totalAmount - advanceAmount;
    } else {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "A valid packageId or accepted rfqId and quoteId are required to create a booking."
      );
    }

    let reservedSlot = false;
    if (decoratorId && eventDate) {
      const isBlocked = await db.collection("decorator_availability").findOne({
        decoratorId,
        date: eventDate,
      });
      if (isBlocked) {
        return sendError(
          res,
          409,
          "DATE_BLOCKED",
          "This date is blocked by the decorator and unavailable for booking."
        );
      }

      // BUG-11: Atomically claim an existing lock (transferring its reservation) or reserve a new slot
      await pruneExpiredLocksForSlot(db, decoratorId, eventDate);

      if (lockId) {
        const claimedLock = await db.collection("slot_locks").findOneAndDelete({
          lockId,
          decoratorId,
          eventDate,
          expiresAt: { $gt: new Date() },
        });
        if (!claimedLock) {
          return sendError(
            res,
            410,
            "LOCK_EXPIRED",
            "Your slot lock has expired or does not match this studio/date. Please re-check availability."
          );
        }
        reservedSlot = true;
      } else {
        const capacityDoc = await db.collection("decorator_capacity").findOne({ decoratorId });
        const maxEventsPerDay =
          capacityDoc?.maxEventsPerDay ?? config.defaultMaxEventsPerDay;
        const reservation = await reserveSlotAtomically(db, decoratorId, eventDate, maxEventsPerDay);
        if (!reservation.reserved) {
          return sendError(
            res,
            409,
            "SLOT_FULL",
            "This date is already fully booked for this studio. Please choose another date."
          );
        }
        reservedSlot = true;
      }
    }

    const startTime = cleanString(data.startTime, 20);
    const endTime = cleanString(data.endTime, 20);
    const eventTime =
      startTime && endTime ? `${startTime} - ${endTime}` : cleanString(data.eventTime, 40);
    const venueLat =
      data.venueLat !== null && data.venueLat !== undefined && data.venueLat !== "" && Number.isFinite(Number(data.venueLat))
        ? Number(data.venueLat)
        : null;
    const venueLng =
      data.venueLng !== null && data.venueLng !== undefined && data.venueLng !== "" && Number.isFinite(Number(data.venueLng))
        ? Number(data.venueLng)
        : null;

    const now = new Date().toISOString();
    const bookingId = `BK-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const bookingDoc = {
      id: bookingId,
      eventTitle,
      category,
      date: eventDate,
      eventDate,
      startTime,
      endTime,
      eventTime,
      venue,
      venueName,
      venueAddress,
      city,
      pincode,
      venueLat,
      venueLng,
      specialInstructions: cleanString(data.specialInstructions, 1000),
      decoratorId,
      decoratorName,
      customerId,
      customerName,
      customerEmail,
      customerPhone,
      packageId: resolvedPackageId,
      packageImage,
      rfqId: resolvedRfqId,
      quoteId: resolvedQuoteId,
      addons: resolvedAddons,
      basePrice,
      addonsTotal,
      transportFee,
      taxAmount,
      totalAmount,
      advanceAmount,
      remainingAmount,
      contractAccepted: Boolean(data.contractAccepted),
      contractId: cleanString(data.contractId, 100),
      paymentMethod: cleanString(data.paymentMethod, 50),
      // Never trust client payment status or settlement flags
      paymentStatus: "Pending",
      advancePaid: false,
      settled60: false,
      teardownDone: false,
      status: "Pending Payment",
      workflowStage: "Pending Payment",
      createdAt: now,
      updatedAt: now,
    };

    try {
      await db.collection("bookings").insertOne({ ...bookingDoc });
    } catch (insertErr) {
      if (reservedSlot && decoratorId && eventDate) {
        await releaseSlotReservation(db, decoratorId, eventDate);
      }
      throw insertErr;
    }

    // BUG-06: Emit booking notification server-side instead of trusting client POST /notifications
    if (decoratorId) {
      await createServerNotification(db, {
        type: "booking_created",
        title: "New Booking Request",
        message: `${customerName || "A customer"} created booking ${bookingId} for ${eventDate}.`,
        userId: decoratorId,
        bookingId,
        decoratorId,
        decoratorName,
        customerName,
        customerPhone,
        eventDate,
        venue,
        createdBy: req.user.id,
      }).catch((err) => {
        console.warn("[NOTIFICATION] Failed to record booking notification:", err?.message);
      });
    }

    return res.status(201).json({ ok: true, booking: bookingDoc, data: bookingDoc });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/bookings/:bookingId/verify-payment
// Fail-closed payment gateway verification scaffold (Razorpay / Stripe).
// Never marks a booking Paid/Confirmed without verified server-side gateway confirmation.
router.post("/:bookingId/verify-payment", async (req, res, next) => {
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
      (booking.customerEmail &&
        booking.customerEmail.toLowerCase() === req.user.email.toLowerCase());
    if (!isOwner) {
      return sendError(res, 403, "FORBIDDEN", "Not authorized to verify payment for this booking.");
    }

    const gatewayConfigured = Boolean(
      (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) ||
        process.env.STRIPE_SECRET_KEY
    );
    if (!gatewayConfigured) {
      return sendError(
        res,
        503,
        "PAYMENT_GATEWAY_NOT_CONFIGURED",
        "Payment gateway credentials are not configured yet. Booking remains in Pending Payment status."
      );
    }

    return sendError(
      res,
      501,
      "PAYMENT_VERIFICATION_NOT_IMPLEMENTED",
      "Payment gateway signature verification is awaiting provider credentials."
    );
  } catch (err) {
    return next(err);
  }
});

// PUT /api/v1/bookings/:bookingId/status (BUG-20: strict workflow state machine)
router.put("/:bookingId/status", async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    const input = parseBody(bookingStatusUpdateSchema, req.body);
    const nextStatus = input.status || "";
    const nextStage = input.workflowStage || "";

    if (!nextStatus && !nextStage) {
      return sendError(res, 400, "VALIDATION_ERROR", "Status or workflowStage is required.");
    }

    if (nextStage && !ALLOWED_WORKFLOW_STAGES.has(nextStage)) {
      return sendError(res, 400, "VALIDATION_ERROR", `Invalid workflowStage: "${nextStage}".`);
    }

    if (nextStatus && !ALLOWED_BOOKING_STATUSES.has(nextStatus)) {
      return sendError(res, 400, "VALIDATION_ERROR", `Invalid booking status: "${nextStatus}".`);
    }

    const db = await getDb();
    const booking = await db.collection("bookings").findOne({ id: bookingId });
    if (!booking) {
      return sendError(res, 404, "NOT_FOUND", "Booking not found.");
    }

    const isAdmin = req.user.role === "admin";
    const isAssignedDecorator =
      req.user.role === "decorator" && booking.decoratorId === req.user.id;
    if (!isAdmin && !isAssignedDecorator) {
      return sendError(
        res,
        403,
        "FORBIDDEN",
        "Only the assigned decorator or an admin can update operational booking status."
      );
    }

    const isPendingPayment =
      booking.status === "Pending Payment" ||
      booking.workflowStage === "Pending Payment" ||
      booking.advancePaid === false;
    if (!isAdmin && isPendingPayment) {
      return sendError(
        res,
        402,
        "PAYMENT_REQUIRED",
        "Advance payment must be verified before transitioning a Pending Payment booking."
      );
    }

    const currentStage =
      booking.workflowStage || (booking.advancePaid ? "Booking Confirmed" : "Pending Payment");

    if (nextStage && nextStage !== currentStage && !isAdmin) {
      const allowedNext = ALLOWED_STAGE_TRANSITIONS[currentStage] || [];
      if (!allowedNext.includes(nextStage)) {
        const msg =
          currentStage === "Upload Photos" && nextStage === "Customer Sign-Off"
            ? "Customer sign-off must be completed by the customer."
            : `Cannot transition booking from "${currentStage}" to "${nextStage}".`;
        return sendError(res, 409, "INVALID_STATE_TRANSITION", msg);
      }
    }

    if (!isAdmin && nextStatus === "Settled" && booking.settled60 !== true) {
      return sendError(
        res,
        402,
        "PAYMENT_REQUIRED",
        "Remaining 60% balance payment must be verified before marking a booking as Settled."
      );
    }

    if (
      !isAdmin &&
      (nextStatus === "Closed" || nextStatus === "Completed") &&
      currentStage !== "Remaining 60% Payment Settlement" &&
      currentStage !== "Teardown"
    ) {
      return sendError(
        res,
        409,
        "INVALID_STATE_TRANSITION",
        `Cannot mark booking "${nextStatus}" from stage "${currentStage}".`
      );
    }

    if (!isAdmin && nextStatus === "Pending Payment" && !isPendingPayment) {
      return sendError(
        res,
        409,
        "INVALID_STATE_TRANSITION",
        "Cannot revert a paid booking back to Pending Payment."
      );
    }

    const updates = { updatedAt: new Date().toISOString() };
    if (nextStatus) updates.status = nextStatus;
    if (nextStage) updates.workflowStage = nextStage;

    await db.collection("bookings").updateOne({ id: bookingId }, { $set: updates });
    return res.json({ ok: true, updates });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/bookings/:bookingId/confirm
// Strictly requires existing booking, owner/admin authorization, and whitelisted non-financial fields.
router.post("/:bookingId/confirm", async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    const db = await getDb();

    const existing = await db
      .collection("bookings")
      .findOne({ id: bookingId }, { projection: { _id: 0 } });
    if (!existing) {
      return sendError(res, 404, "NOT_FOUND", "Booking not found.");
    }

    const isAuthorized =
      req.user.role === "admin" ||
      existing.decoratorId === req.user.id ||
      existing.customerId === req.user.id ||
      (existing.customerEmail &&
        existing.customerEmail.toLowerCase() === req.user.email.toLowerCase());
    if (!isAuthorized) {
      return sendError(res, 403, "FORBIDDEN", "Not authorized to confirm this booking.");
    }

    if (existing.paymentStatus !== "Paid" && !existing.advancePaid && req.user.role !== "admin") {
      return sendError(
        res,
        402,
        "PAYMENT_REQUIRED",
        "Booking cannot be confirmed before advance payment is verified."
      );
    }

    const now = new Date().toISOString();
    const note = cleanString(req.body?.note || req.body?.confirmationNote, 500);
    const updates = {
      confirmedBy: req.user.id,
      confirmedAt: now,
      updatedAt: now,
      ...(note ? { confirmationNote: note } : {}),
    };

    await db.collection("bookings").updateOne({ id: bookingId }, { $set: updates });
    const updated = await db
      .collection("bookings")
      .findOne({ id: bookingId }, { projection: { _id: 0 } });

    return res.json({ ok: true, booking: updated });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/bookings/:bookingId/check-ins (BUG-05 + BUG-09)
router.post("/:bookingId/check-ins", async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    if (req.user.role !== "decorator" && req.user.role !== "admin") {
      return sendError(res, 403, "FORBIDDEN", "Only decorators or admins can record GPS check-ins.");
    }

    const db = await getDb();
    const booking = await db.collection("bookings").findOne({ id: bookingId });
    if (!booking) {
      return sendError(res, 404, "NOT_FOUND", "Booking not found.");
    }
    if (req.user.role !== "admin" && booking.decoratorId !== req.user.id) {
      return sendError(res, 403, "FORBIDDEN", "Not authorized to check in for this booking.");
    }
    if (
      req.user.role !== "admin" &&
      (booking.status === "Pending Payment" || booking.advancePaid === false)
    ) {
      return sendError(res, 402, "PAYMENT_REQUIRED", "Advance payment must be verified before check-in.");
    }

    const input = parseBody(bookingCheckinSchema, req.body);
    const doc = {
      id: `CHK-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      bookingId,
      decoratorId: booking.decoratorId,
      recordedBy: req.user.id,
      ...(input.note ? { note: input.note } : {}),
      ...(input.lat !== undefined ? { lat: input.lat } : {}),
      ...(input.lng !== undefined ? { lng: input.lng } : {}),
      ...(input.address ? { address: input.address } : {}),
      createdAt: new Date().toISOString(),
    };
    await db.collection("gps_checkins").insertOne({ ...doc });
    return res.status(201).json({ ok: true, checkin: doc });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/bookings/:bookingId/event-photos (BUG-05 + BUG-09)
router.post("/:bookingId/event-photos", async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    if (req.user.role !== "decorator" && req.user.role !== "admin") {
      return sendError(res, 403, "FORBIDDEN", "Only decorators or admins can upload event photos.");
    }

    const db = await getDb();
    const booking = await db.collection("bookings").findOne({ id: bookingId });
    if (!booking) {
      return sendError(res, 404, "NOT_FOUND", "Booking not found.");
    }
    if (req.user.role !== "admin" && booking.decoratorId !== req.user.id) {
      return sendError(res, 403, "FORBIDDEN", "Not authorized to upload photos for this booking.");
    }
    if (
      req.user.role !== "admin" &&
      (booking.status === "Pending Payment" || booking.advancePaid === false)
    ) {
      return sendError(res, 402, "PAYMENT_REQUIRED", "Advance payment must be verified before uploading setup photos.");
    }

    const input = parseBody(bookingEventPhotoSchema, req.body);
    const rawUrl = input.url || input.imageUrl || input.photo || "";
    if (!rawUrl) {
      return sendError(res, 400, "VALIDATION_ERROR", "Photo URL or data is required.");
    }
    const persistedUrl = await persistDataUrlToUpload(rawUrl, "", req.user.id, {
      folderKey: "before-after",
    });

    const now = new Date().toISOString();
    const doc = {
      id: `PHO-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      bookingId,
      decoratorId: booking.decoratorId,
      uploadedBy: req.user.id,
      url: persistedUrl || rawUrl,
      label: input.label || "Setup Photo",
      ...(input.caption ? { caption: input.caption } : {}),
      createdAt: now,
    };
    await db.collection("before_after_photos").insertOne({ ...doc });
    await db.collection("bookings").updateOne(
      { id: bookingId },
      {
        $push: {
          verificationPhotos: {
            id: doc.id,
            url: doc.url,
            label: doc.label,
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

// POST /api/v1/bookings/:bookingId/signoff (BUG-09 + BUG-20)
router.post("/:bookingId/signoff", async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    const db = await getDb();
    const booking = await db.collection("bookings").findOne({ id: bookingId });
    if (!booking) {
      return sendError(res, 404, "NOT_FOUND", "Booking not found.");
    }

    const isAdmin = req.user.role === "admin";
    const isOwningCustomer =
      req.user.role === "customer" &&
      (booking.customerId === req.user.id ||
        (booking.customerEmail &&
          req.user.email &&
          booking.customerEmail.toLowerCase() === req.user.email.toLowerCase()));

    if (!isAdmin && !isOwningCustomer) {
      return sendError(
        res,
        403,
        "FORBIDDEN",
        "Only the booking customer or an admin can complete customer sign-off."
      );
    }

    if (
      !isAdmin &&
      (booking.status === "Pending Payment" ||
        booking.workflowStage === "Pending Payment" ||
        booking.advancePaid === false)
    ) {
      return sendError(
        res,
        402,
        "PAYMENT_REQUIRED",
        "Advance payment must be verified before customer sign-off."
      );
    }

    if (!isAdmin && booking.workflowStage !== "Upload Photos") {
      return sendError(
        res,
        409,
        "INVALID_STATE_TRANSITION",
        `Customer sign-off is only permitted at "Upload Photos" stage (current: "${booking.workflowStage || "Unknown"}").`
      );
    }

    const input = parseBody(bookingSignoffSchema, req.body);
    const now = new Date().toISOString();
    const doc = {
      id: `SIG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      bookingId,
      decoratorId: booking.decoratorId,
      signedBy: req.user.id,
      signedByRole: req.user.role,
      ...(input.note ? { note: input.note } : {}),
      ...(input.rating !== undefined ? { rating: input.rating } : {}),
      createdAt: now,
    };
    await db.collection("signoffs").insertOne({ ...doc });
    // BUG-20: Do NOT mark settled60: true or status: "Settled" without verified payment
    await db
      .collection("bookings")
      .updateOne(
        { id: bookingId },
        {
          $set: {
            status: "Signed Off",
            workflowStage: "Customer Sign-Off",
            customerSignedOffAt: now,
            customerSignedOffBy: req.user.id,
            updatedAt: now,
          },
        }
      );
    return res.status(201).json({ ok: true, signoff: doc });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/bookings/:bookingId/teardown (BUG-05 + BUG-09)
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
    if (req.user.role !== "admin" && booking.decoratorId !== req.user.id) {
      return sendError(res, 403, "FORBIDDEN", "Not authorized to confirm teardown for this booking.");
    }
    if (
      req.user.role !== "admin" &&
      (booking.status === "Pending Payment" || booking.advancePaid === false)
    ) {
      return sendError(res, 402, "PAYMENT_REQUIRED", "Advance payment must be verified before teardown.");
    }

    const input = parseBody(bookingTeardownSchema, req.body);
    const now = new Date().toISOString();
    const doc = {
      id: `TDR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      bookingId,
      decoratorId: booking.decoratorId,
      confirmedBy: req.user.id,
      ...(input.note ? { note: input.note } : {}),
      createdAt: now,
    };
    await db.collection("teardowns").insertOne({ ...doc });
    await db
      .collection("bookings")
      .updateOne(
        { id: bookingId },
        { $set: { status: "Closed", workflowStage: "Teardown", teardownDone: true, updatedAt: now } }
      );
    return res.status(201).json({ ok: true, teardown: doc });
  } catch (err) {
    return next(err);
  }
});

export default router;
