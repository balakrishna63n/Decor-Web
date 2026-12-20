import { Router } from "express";
import crypto from "crypto";
import { config } from "../config/env.js";
import { getDb } from "../lib/mongodb.js";
import { parsePagination, sendError } from "../lib/errors.js";
import { persistDataUrlToUpload } from "../lib/uploads.js";
import { authenticate, optionalAuth } from "../middleware/auth.js";

const router = Router();

function normalizeDecoratorPhotos(dec) {
  const catPhotos =
    dec?.categoryPhotos && typeof dec.categoryPhotos === "object"
      ? Object.values(dec.categoryPhotos)
          .flat()
          .filter((u) => typeof u === "string" && Boolean(u))
      : [];
  const prevPhotos =
    Array.isArray(dec?.previousPhotos) && dec.previousPhotos.length > 0
      ? dec.previousPhotos
      : catPhotos;
  return { ...dec, previousPhotos: prevPhotos };
}

function sanitizePublicDecorator(dec) {
  const {
    _id,
    password: _password,
    gstCertData: _gstCertData,
    panCardData: _panCardData,
    aadhaarCardData: _aadhaarCardData,
    bankAccountNumber: _bankAccountNumber,
    bankAccountName: _bankAccountName,
    ifsc: _ifsc,
    aadhaar: _aadhaar,
    pan: _pan,
    ...publicFields
  } = dec;
  return normalizeDecoratorPhotos(publicFields);
}

function ensureDecoratorOwnerOrAdmin(req, res, decoratorId) {
  if (!req.user) {
    sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
    return false;
  }
  if (req.user.role === "admin" || req.user.id === decoratorId) {
    return true;
  }
  sendError(res, 403, "FORBIDDEN", "Not authorized to access this decorator workspace.");
  return false;
}

// GET /api/v1/decorators (public, paginated & filtered)
router.get("/", async (req, res, next) => {
  try {
    const city = typeof req.query.city === "string" ? req.query.city.trim() : "";
    const pincode = typeof req.query.pincode === "string" ? req.query.pincode.trim() : "";
    const eventDate = typeof req.query.eventDate === "string" ? req.query.eventDate.trim() : "";
    const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
    const budgetParam =
      typeof req.query.maxBudget === "string"
        ? req.query.maxBudget.trim()
        : typeof req.query.budget === "string"
        ? req.query.budget.trim()
        : "";
    const maxBudget =
      budgetParam && !Number.isNaN(Number(budgetParam)) ? Number(budgetParam) : null;
    const { page, limit, skip } = parsePagination(req.query, 50, 200);

    const db = await getDb();
    const decoratorQuery = { status: "Approved" };
    if (city) {
      decoratorQuery.city = { $regex: city, $options: "i" };
    }
    if (pincode) {
      decoratorQuery.$or = [
        { pincode: { $regex: `^${pincode}`, $options: "i" } },
        { pincodes: { $elemMatch: { $regex: `^${pincode}`, $options: "i" } } },
      ];
    }

    const [decorators, packages, blockedAvailability] = await Promise.all([
      db
        .collection("decorators")
        .find(decoratorQuery, { projection: { _id: 0, password: 0 } })
        .toArray(),
      db.collection("packages").find({}, { projection: { _id: 0 } }).toArray(),
      eventDate
        ? db
            .collection("decorator_availability")
            .find({ date: eventDate }, { projection: { _id: 0, decoratorId: 1 } })
            .toArray()
        : Promise.resolve([]),
    ]);

    const blockedIds = new Set(blockedAvailability.map((a) => a.decoratorId));

    const filtered = decorators
      .filter((dec) => !blockedIds.has(dec.id))
      .map((dec) => {
        let decPackages = packages.filter((p) => p.decoratorId === dec.id);
        if (category && category !== "all") {
          decPackages = decPackages.filter(
            (p) => p.category?.toLowerCase() === category.toLowerCase()
          );
        }
        if (maxBudget !== null) {
          decPackages = decPackages.filter((p) => Number(p.price) <= maxBudget);
        }
        if (eventDate) {
          decPackages = decPackages.filter(
            (p) =>
              !Array.isArray(p.availableDates) ||
              p.availableDates.length === 0 ||
              p.availableDates.includes(eventDate)
          );
        }
        return {
          ...sanitizePublicDecorator(dec),
          matchingPackagesCount: decPackages.length,
          startingPrice: decPackages.length
            ? Math.min(...decPackages.map((p) => Number(p.price) || 0))
            : null,
        };
      })
      .filter((dec) => {
        if ((category && category !== "all") || maxBudget !== null) {
          return dec.matchingPackagesCount > 0;
        }
        return true;
      });

    const total = filtered.length;
    const paged = filtered.slice(skip, skip + limit);

    return res.json({
      ok: true,
      decorators: paged,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/decorators/:decoratorId
router.get("/:decoratorId", optionalAuth, async (req, res, next) => {
  try {
    const { decoratorId } = req.params;
    const db = await getDb();
    const dec = await db
      .collection("decorators")
      .findOne({ id: decoratorId }, { projection: { _id: 0, password: 0 } });

    if (!dec) {
      return sendError(res, 404, "NOT_FOUND", "Decorator not found.");
    }

    const isPrivileged =
      req.user && (req.user.role === "admin" || req.user.id === decoratorId);
    const packages = await db
      .collection("packages")
      .find({ decoratorId }, { projection: { _id: 0 } })
      .toArray();

    return res.json({
      ok: true,
      decorator: isPrivileged ? normalizeDecoratorPhotos(dec) : sanitizePublicDecorator(dec),
      packages,
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/decorators/:decoratorId
router.patch("/:decoratorId", authenticate, async (req, res, next) => {
  try {
    const { decoratorId } = req.params;
    if (!ensureDecoratorOwnerOrAdmin(req, res, decoratorId)) return;

    const db = await getDb();
    const existing = await db
      .collection("decorators")
      .findOne({ id: decoratorId }, { projection: { _id: 0, status: 1 } });

    if (!existing) {
      return sendError(res, 404, "NOT_FOUND", "Decorator not found.");
    }

    if (req.user.role !== "admin" && existing.status !== "Approved") {
      return sendError(
        res,
        403,
        "APPROVAL_REQUIRED",
        "Profile editing is only allowed after Admin approval."
      );
    }

    const updates = req.body?.updates || req.body || {};
    const allowedKeys = [
      "studioName",
      "ownerName",
      "email",
      "phone",
      "city",
      "businessDetails",
      "profileImage",
      "serviceRadiusKm",
      "gst",
      "pan",
      "aadhaar",
      "bankAccountName",
      "bankAccountNumber",
      "ifsc",
      "bankName",
      "portfolioTags",
      "categoryPhotos",
      "previousPhotos",
    ];

    const safeUpdates = { updatedAt: new Date().toISOString() };
    for (const key of allowedKeys) {
      if (key in updates && updates[key] !== undefined) {
        if (key === "profileImage" && typeof updates[key] === "string") {
          safeUpdates[key] = updates[key].startsWith("data:")
            ? await persistDataUrlToUpload(updates[key], "", decoratorId)
            : updates[key].trim();
        } else {
          safeUpdates[key] =
            typeof updates[key] === "string" ? updates[key].trim() : updates[key];
        }
      }
    }

    await db.collection("decorators").updateOne({ id: decoratorId }, { $set: safeUpdates });
    const updated = await db
      .collection("decorators")
      .findOne({ id: decoratorId }, { projection: { _id: 0, password: 0 } });
    return res.json({ ok: true, decorator: normalizeDecoratorPhotos(updated) });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/decorators/:decoratorId/workspace
router.get("/:decoratorId/workspace", authenticate, async (req, res, next) => {
  try {
    const { decoratorId } = req.params;
    if (!ensureDecoratorOwnerOrAdmin(req, res, decoratorId)) return;

    const db = await getDb();
    const [
      decorator,
      packages,
      availability,
      capacityDoc,
      assignments,
      quotes,
      bookings,
      checkins,
      photos,
      signoffs,
      teardowns,
    ] = await Promise.all([
      db
        .collection("decorators")
        .findOne({ id: decoratorId }, { projection: { _id: 0, password: 0 } }),
      db.collection("packages").find({ decoratorId }, { projection: { _id: 0 } }).toArray(),
      db
        .collection("decorator_availability")
        .find({ decoratorId }, { projection: { _id: 0 } })
        .toArray(),
      db.collection("decorator_capacity").findOne({ decoratorId }, { projection: { _id: 0 } }),
      db
        .collection("rfq_assignments")
        .find({ decoratorId }, { projection: { _id: 0 } })
        .sort({ assignedAt: -1 })
        .toArray(),
      db
        .collection("bids")
        .find({ decoratorId }, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .toArray(),
      db.collection("bookings").find({ decoratorId }, { projection: { _id: 0 } }).toArray(),
      db.collection("gps_checkins").find({ decoratorId }, { projection: { _id: 0 } }).toArray(),
      db
        .collection("before_after_photos")
        .find({ decoratorId }, { projection: { _id: 0 } })
        .toArray(),
      db.collection("signoffs").find({ decoratorId }, { projection: { _id: 0 } }).toArray(),
      db.collection("teardowns").find({ decoratorId }, { projection: { _id: 0 } }).toArray(),
    ]);

    if (!decorator) {
      return sendError(res, 404, "NOT_FOUND", "Decorator not found.");
    }

    const assignedRfqIds = assignments.map((a) => a.rfqId).filter(Boolean);
    const rfqDocs = assignedRfqIds.length
      ? await db
          .collection("rfqs")
          .find({ id: { $in: assignedRfqIds } }, { projection: { _id: 0 } })
          .toArray()
      : [];
    const rfqMap = new Map(rfqDocs.map((r) => [r.id, r]));
    const rfqs = assignments
      .map((a) => {
        const rfq = rfqMap.get(a.rfqId);
        if (!rfq) return null;
        return {
          ...rfq,
          distanceKm: a.distanceKm,
          assignedAt: a.assignedAt,
          assignmentStatus: a.status || rfq.status || "Submitted",
        };
      })
      .filter(Boolean);

    const maxEventsPerDay = capacityDoc?.maxEventsPerDay ?? config.defaultMaxEventsPerDay;
    const blockedDates = availability
      .map((a) => (typeof a.date === "string" ? a.date : ""))
      .filter(Boolean);

    const bookedCountByDate = {};
    for (const b of bookings) {
      const d =
        typeof b.eventDate === "string" && b.eventDate
          ? b.eventDate
          : typeof b.date === "string"
          ? b.date
          : "";
      if (d) bookedCountByDate[d] = (bookedCountByDate[d] || 0) + 1;
    }

    return res.json({
      ok: true,
      decorator: normalizeDecoratorPhotos(decorator),
      packages,
      availability,
      blockedDates,
      bookedCountByDate,
      maxEventsPerDay,
      rfqs,
      quotes,
      bookings,
      checkins,
      photos,
      signoffs,
      teardowns,
    });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/v1/decorators/:decoratorId/onboarding
router.put("/:decoratorId/onboarding", authenticate, async (req, res, next) => {
  try {
    const { decoratorId } = req.params;
    if (!ensureDecoratorOwnerOrAdmin(req, res, decoratorId)) return;

    const payload = { ...(req.body || {}) };
    delete payload._id;
    delete payload.password;
    delete payload.id;
    if (req.user.role !== "admin") {
      delete payload.status;
    }
    payload.updatedAt = new Date().toISOString();

    const db = await getDb();
    await db
      .collection("decorators")
      .updateOne({ id: decoratorId }, { $set: payload }, { upsert: false });

    const updated = await db
      .collection("decorators")
      .findOne({ id: decoratorId }, { projection: { _id: 0, password: 0 } });
    return res.json({ ok: true, decorator: updated });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/v1/decorators/:decoratorId/availability/:date
router.put("/:decoratorId/availability/:date", authenticate, async (req, res, next) => {
  try {
    const { decoratorId, date } = req.params;
    if (!ensureDecoratorOwnerOrAdmin(req, res, decoratorId)) return;

    const db = await getDb();
    const desired = req.body?.status;

    const existing = await db.collection("decorator_availability").findOne({
      decoratorId,
      date,
    });

    if (desired === "Available" || (desired === undefined && existing)) {
      await db.collection("decorator_availability").deleteOne({ decoratorId, date });
      return res.json({ ok: true, date, status: "Available", removed: true });
    }

    const doc = {
      decoratorId,
      date,
      status: "Blocked",
      reason: typeof req.body?.reason === "string" ? req.body.reason.trim() : "",
      updatedAt: new Date().toISOString(),
    };
    await db
      .collection("decorator_availability")
      .updateOne({ decoratorId, date }, { $set: doc }, { upsert: true });

    return res.json({ ok: true, date, status: "Blocked", data: doc });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/v1/decorators/:decoratorId/capacity
router.put("/:decoratorId/capacity", authenticate, async (req, res, next) => {
  try {
    const { decoratorId } = req.params;
    if (!ensureDecoratorOwnerOrAdmin(req, res, decoratorId)) return;

    const maxEventsPerDay = Number(req.body?.maxEventsPerDay);
    if (!Number.isFinite(maxEventsPerDay) || maxEventsPerDay < 1 || maxEventsPerDay > 50) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "maxEventsPerDay must be a number between 1 and 50."
      );
    }

    const db = await getDb();
    await db
      .collection("decorator_capacity")
      .updateOne(
        { decoratorId },
        { $set: { decoratorId, maxEventsPerDay: Math.floor(maxEventsPerDay), updatedAt: new Date().toISOString() } },
        { upsert: true }
      );

    return res.json({ ok: true, decoratorId, maxEventsPerDay: Math.floor(maxEventsPerDay) });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/decorators/:decoratorId/packages
router.post("/:decoratorId/packages", authenticate, async (req, res, next) => {
  try {
    const { decoratorId } = req.params;
    if (!ensureDecoratorOwnerOrAdmin(req, res, decoratorId)) return;

    const db = await getDb();
    const decorator = await db
      .collection("decorators")
      .findOne({ id: decoratorId }, { projection: { _id: 0, status: 1, studioName: 1 } });

    if (!decorator) {
      return sendError(res, 404, "NOT_FOUND", "Decorator not found.");
    }
    if (req.user.role !== "admin" && decorator.status !== "Approved") {
      return sendError(
        res,
        403,
        "APPROVAL_REQUIRED",
        "Decorator must be approved by Admin before creating packages."
      );
    }

    const pkg = req.body || {};
    const doc = {
      ...pkg,
      id:
        typeof pkg.id === "string" && pkg.id.trim()
          ? pkg.id.trim()
          : `pkg-${Date.now().toString(36)}-${crypto.randomBytes(2).toString("hex")}`,
      decoratorId,
      decoratorName: pkg.decoratorName || decorator.studioName || "",
      photos: Array.isArray(pkg.photos) ? pkg.photos : pkg.image ? [pkg.image] : [],
      additionalServices: Array.isArray(pkg.additionalServices) ? pkg.additionalServices : [],
      createdAt: new Date().toISOString(),
    };

    await db.collection("packages").insertOne({ ...doc });
    return res.status(201).json({ ok: true, pkg: doc });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/decorators/:decoratorId/leads
router.get("/:decoratorId/leads", authenticate, async (req, res, next) => {
  try {
    const { decoratorId } = req.params;
    if (!ensureDecoratorOwnerOrAdmin(req, res, decoratorId)) return;

    const db = await getDb();
    const decorator = await db
      .collection("decorators")
      .findOne({ id: decoratorId }, { projection: { _id: 0, id: 1 } });
    if (!decorator) {
      return sendError(res, 404, "NOT_FOUND", "Decorator not found.");
    }

    const assignments = await db
      .collection("rfq_assignments")
      .find({ decoratorId }, { projection: { _id: 0 } })
      .sort({ assignedAt: -1 })
      .toArray();

    if (assignments.length === 0) {
      return res.json({ ok: true, rfqs: [] });
    }

    const rfqIds = assignments.map((a) => a.rfqId).filter(Boolean);
    const rfqDocs = await db
      .collection("rfqs")
      .find({ id: { $in: rfqIds } }, { projection: { _id: 0 } })
      .toArray();

    const rfqMap = new Map(rfqDocs.map((r) => [r.id, r]));
    const matchedRfqs = assignments
      .map((a) => {
        const rfq = rfqMap.get(a.rfqId);
        if (!rfq) return null;
        return {
          ...rfq,
          distanceKm: a.distanceKm,
          assignedAt: a.assignedAt,
          assignmentStatus: a.status || rfq.status || "Submitted",
        };
      })
      .filter(Boolean);

    return res.json({ ok: true, rfqs: matchedRfqs });
  } catch (err) {
    return next(err);
  }
});

export default router;
