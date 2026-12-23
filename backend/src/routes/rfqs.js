import { Router } from "express";
import crypto from "crypto";
import { config } from "../config/env.js";
import { getDb } from "../lib/mongodb.js";
import { sendError } from "../lib/errors.js";
import { persistDataUrlToUpload } from "../lib/uploads.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate);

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

function calculateVenueToDecoratorDistanceKm(venue, decorator) {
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
    venue.pincode.length >= 3 &&
    decPin.length >= 3 &&
    decPin.slice(0, 3) === venue.pincode.slice(0, 3)
  ) {
    return 8;
  }

  const decCity = typeof decorator.city === "string" ? decorator.city.trim().toLowerCase() : "";
  const vCity = typeof venue.city === "string" ? venue.city.trim().toLowerCase() : "";
  if (vCity && decCity) {
    if (decCity === vCity || decCity.includes(vCity) || vCity.includes(decCity)) {
      return 12;
    }
    const decTokens = decCity.split(/[\s,.-]+/).filter((t) => t.length >= 3);
    const vTokens = vCity.split(/[\s,.-]+/).filter((t) => t.length >= 3);
    if (decTokens.some((t) => vTokens.includes(t))) {
      return 12;
    }
  }

  return 999;
}

// POST /api/v1/rfqs
router.post("/", async (req, res, next) => {
  try {
    const body = req.body || {};
    const eventCategory = String(body.eventCategory || body.eventType || "").trim();
    const eventDate = String(body.eventDate || "").trim();
    const eventTime = String(body.eventTime || "").trim();
    const venueName = String(body.venueName || "").trim();
    const venueAddress = String(body.venueAddress || "").trim();
    const city = String(body.city || "").trim();
    const pincode = String(body.pincode || "").trim();
    const lengthFt = Number(body.lengthFt);
    const widthFt = Number(body.widthFt);
    const heightFt = body.heightFt ? Number(body.heightFt) : null;
    const requirements = String(body.requirements || "").trim();

    const venueLat =
      body.venueLat !== undefined && body.venueLat !== "" && !Number.isNaN(Number(body.venueLat))
        ? Number(body.venueLat)
        : null;
    const venueLng =
      body.venueLng !== undefined && body.venueLng !== "" && !Number.isNaN(Number(body.venueLng))
        ? Number(body.venueLng)
        : null;
    const minBudget =
      body.minBudget !== undefined && body.minBudget !== "" && !Number.isNaN(Number(body.minBudget))
        ? Number(body.minBudget)
        : 0;
    const maxBudget =
      body.maxBudget !== undefined && body.maxBudget !== "" && !Number.isNaN(Number(body.maxBudget))
        ? Number(body.maxBudget)
        : 0;

    const customerName = String(body.customerName || req.user.name || "").trim();
    const customerEmail = String(body.customerEmail || req.user.email || "").trim();
    const customerPhone = String(body.customerPhone || "").trim();

    if (!eventCategory) return sendError(res, 400, "VALIDATION_ERROR", "Event Category is required.");
    if (!eventDate) return sendError(res, 400, "VALIDATION_ERROR", "Event Date is required.");
    if (!venueAddress) return sendError(res, 400, "VALIDATION_ERROR", "Venue Address is required.");
    if (!city) return sendError(res, 400, "VALIDATION_ERROR", "City is required.");
    if (!pincode) return sendError(res, 400, "VALIDATION_ERROR", "Pincode is required.");
    if (!lengthFt || Number.isNaN(lengthFt) || lengthFt <= 0) {
      return sendError(res, 400, "VALIDATION_ERROR", "Valid Venue Length (in feet) is required.");
    }
    if (!widthFt || Number.isNaN(widthFt) || widthFt <= 0) {
      return sendError(res, 400, "VALIDATION_ERROR", "Valid Venue Width (in feet) is required.");
    }
    if (!requirements) {
      return sendError(res, 400, "VALIDATION_ERROR", "Decoration Requirements are required.");
    }
    if (!customerName || !customerEmail || !customerPhone) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Customer name, email, and mobile number are required."
      );
    }

    const db = await getDb();
    const rawMoodboard = Array.isArray(body.moodboardImages) ? body.moodboardImages : [];
    const rawVenueImgs = Array.isArray(body.venueImages) ? body.venueImages : [];

    const moodboardImages = (
      await Promise.all(
        rawMoodboard.map((u) =>
          typeof u === "string" ? persistDataUrlToUpload(u, "", req.user.id) : Promise.resolve("")
        )
      )
    ).filter(Boolean);

    const venueImages = (
      await Promise.all(
        rawVenueImgs.map((u) =>
          typeof u === "string" ? persistDataUrlToUpload(u, "", req.user.id) : Promise.resolve("")
        )
      )
    ).filter(Boolean);

    const rfqId = `RFQ-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;

    const dimensions = heightFt ? `${lengthFt}×${widthFt}×${heightFt} ft` : `${lengthFt}×${widthFt} ft`;
    const submittedAt = new Date().toISOString();

    const rfqDoc = {
      id: rfqId,
      customerId: req.user.id,
      customerName,
      customerEmail,
      customerPhone,
      eventCategory,
      eventType: eventCategory,
      eventDate,
      eventTime,
      venueName,
      venueAddress,
      city,
      pincode,
      venueLat,
      venueLng,
      lengthFt,
      widthFt,
      heightFt,
      dimensions,
      requirements,
      moodboardImages,
      venueImages,
      minBudget,
      maxBudget,
      budget: maxBudget || minBudget || 0,
      status: "Submitted",
      submittedAt,
    };

    await db.collection("rfqs").insertOne({ ...rfqDoc });

    const approvedDecorators = await db
      .collection("decorators")
      .find({ status: "Approved", active: { $ne: false } }, { projection: { _id: 0, password: 0 } })
      .toArray();

    const matchedDecorators = [];
    for (const dec of approvedDecorators) {
      const decId = typeof dec.id === "string" ? dec.id : "";
      if (!decId) continue;

      const radiusKm =
        Number(dec.serviceRadiusKm) > 0
          ? Number(dec.serviceRadiusKm)
          : config.defaultServiceRadiusKm;
      const distanceKm = calculateVenueToDecoratorDistanceKm(
        { city, pincode, lat: venueLat, lng: venueLng },
        dec
      );

      if (distanceKm <= radiusKm) {
        await db.collection("rfq_assignments").updateOne(
          { rfqId, decoratorId: decId },
          {
            $setOnInsert: {
              rfqId,
              decoratorId: decId,
              distanceKm,
              status: "Submitted",
              assignedAt: submittedAt,
            },
          },
          { upsert: true }
        );
        matchedDecorators.push({
          decoratorId: decId,
          studioName: typeof dec.studioName === "string" ? dec.studioName : "Decorator Studio",
          distanceKm,
        });
      }
    }

    // Fallback: if no decorator matched by coordinates/pincode/city, assign to approved active decorators
    if (matchedDecorators.length === 0 && approvedDecorators.length > 0) {
      for (const dec of approvedDecorators) {
        const decId = typeof dec.id === "string" ? dec.id : "";
        if (!decId) continue;
        await db.collection("rfq_assignments").updateOne(
          { rfqId, decoratorId: decId },
          {
            $setOnInsert: {
              rfqId,
              decoratorId: decId,
              distanceKm: null,
              status: "Submitted",
              assignedAt: submittedAt,
            },
          },
          { upsert: true }
        );
        matchedDecorators.push({
          decoratorId: decId,
          studioName: typeof dec.studioName === "string" ? dec.studioName : "Decorator Studio",
          distanceKm: null,
        });
      }
    }

    return res.status(201).json({
      ok: true,
      rfq: rfqDoc,
      matchedCount: matchedDecorators.length,
      matchedDecorators,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/rfqs/:rfqId
router.get("/:rfqId", async (req, res, next) => {
  try {
    const { rfqId } = req.params;
    const db = await getDb();
    const rfq = await db.collection("rfqs").findOne({ id: rfqId }, { projection: { _id: 0 } });
    if (!rfq) {
      return sendError(res, 404, "NOT_FOUND", "RFQ not found.");
    }

    const isOwner = req.user.role === "admin" || rfq.customerId === req.user.id;
    const assignment =
      !isOwner && req.user.role === "decorator"
        ? await db
            .collection("rfq_assignments")
            .findOne({ rfqId, decoratorId: req.user.id })
        : null;

    if (!isOwner && !assignment) {
      return sendError(res, 403, "FORBIDDEN", "Not authorized to view this RFQ.");
    }

    const quotes = await db
      .collection("bids")
      .find({ rfqId }, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();

    return res.json({ ok: true, rfq, quotes });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/rfqs/:rfqId/quotes
router.post("/:rfqId/quotes", async (req, res, next) => {
  try {
    if (req.user.role !== "decorator" && req.user.role !== "admin") {
      return sendError(res, 403, "FORBIDDEN", "Only decorators can submit quotations.");
    }

    const { rfqId } = req.params;
    const db = await getDb();
    const rfqDoc = await db.collection("rfqs").findOne({ id: rfqId });
    if (!rfqDoc) {
      return sendError(res, 404, "NOT_FOUND", "RFQ not found.");
    }

    const decoratorId =
      req.user.role === "admin" && req.body?.decoratorId
        ? req.body.decoratorId
        : req.user.id;
    const dec = await db
      .collection("decorators")
      .findOne({ id: decoratorId }, { projection: { _id: 0, studioName: 1 } });

    const quoteDoc = {
      ...req.body,
      id:
        req.body?.id ||
        `BID-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      rfqId,
      decoratorId,
      customerId: rfqDoc.customerId || "",
      customerEmail: rfqDoc.customerEmail || "",
      decoratorName: req.body?.decoratorName || dec?.studioName || decoratorId,
      status: "Submitted",
      createdAt: new Date().toISOString(),
    };

    await db.collection("bids").insertOne({ ...quoteDoc });
    await Promise.all([
      db
        .collection("rfq_assignments")
        .updateOne({ rfqId, decoratorId }, { $set: { status: "Quoted" } }),
      db
        .collection("rfqs")
        .updateOne({ id: rfqId, status: "Submitted" }, { $set: { status: "Quoted" } }),
    ]);

    return res.status(201).json({ ok: true, quote: quoteDoc });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/rfqs/:rfqId/quotes/:quoteId/accept
router.post("/:rfqId/quotes/:quoteId/accept", async (req, res, next) => {
  try {
    const { rfqId, quoteId } = req.params;
    const db = await getDb();
    const rfq = await db.collection("rfqs").findOne({ id: rfqId });
    if (!rfq) {
      return sendError(res, 404, "NOT_FOUND", "RFQ not found.");
    }

    const allowed = req.user.role === "admin" || rfq.customerId === req.user.id;
    if (!allowed) {
      return sendError(res, 403, "FORBIDDEN", "Only the RFQ owner can accept a quotation.");
    }

    const quote = await db.collection("bids").findOne({ id: quoteId, rfqId });
    if (!quote) {
      return sendError(res, 404, "NOT_FOUND", "Quotation not found for this RFQ.");
    }

    const acceptedAt = new Date().toISOString();
    await Promise.all([
      db
        .collection("bids")
        .updateOne({ id: quoteId }, { $set: { status: "Accepted", acceptedAt } }),
      db.collection("rfqs").updateOne({ id: rfqId }, { $set: { status: "Accepted", acceptedAt } }),
    ]);

    return res.json({ ok: true, rfqId, quoteId, status: "Accepted", acceptedAt });
  } catch (err) {
    return next(err);
  }
});

export default router;
