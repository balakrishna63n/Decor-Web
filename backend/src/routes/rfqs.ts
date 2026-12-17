import { Router, Request, Response } from "express";
import crypto from "crypto";
import { getDb } from "../lib/mongodb";
import { persistDataUrlToUpload } from "../lib/uploads";

const router = Router();

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function calculateVenueToDecoratorDistanceKm(
  venue: { city: string; pincode: string; lat: number | null; lng: number | null },
  decorator: Record<string, unknown>
): number {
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
  if (venue.city && decCity && (decCity === venue.city.toLowerCase() || decCity.includes(venue.city.toLowerCase()) || venue.city.toLowerCase().includes(decCity))) {
    return 12;
  }

  return 999;
}

// POST /api/rfqs — Validate, save RFQ, and run automatic service-radius matching
router.post("/", async (req: Request, res: Response) => {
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
    const heightFt = body.heightFt ? Number(body.heightFt) : undefined;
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

    const customerId = String(body.customerId || "").trim();
    const customerName = String(body.customerName || "").trim();
    const customerEmail = String(body.customerEmail || "").trim();
    const customerPhone = String(body.customerPhone || "").trim();

    // Validate required fields
    if (!eventCategory) {
      return res.status(400).json({ ok: false, error: "Event Category is required." });
    }
    if (!eventDate) {
      return res.status(400).json({ ok: false, error: "Event Date is required." });
    }
    if (!venueAddress) {
      return res.status(400).json({ ok: false, error: "Venue Address is required." });
    }
    if (!city) {
      return res.status(400).json({ ok: false, error: "City is required." });
    }
    if (!pincode) {
      return res.status(400).json({ ok: false, error: "Pincode is required." });
    }
    if (!lengthFt || Number.isNaN(lengthFt) || lengthFt <= 0) {
      return res.status(400).json({ ok: false, error: "Valid Venue Length (in feet) is required." });
    }
    if (!widthFt || Number.isNaN(widthFt) || widthFt <= 0) {
      return res.status(400).json({ ok: false, error: "Valid Venue Width (in feet) is required." });
    }
    if (!requirements) {
      return res.status(400).json({ ok: false, error: "Decoration Requirements are required." });
    }
    if (!customerName) {
      return res.status(400).json({ ok: false, error: "Customer Name is required." });
    }
    if (!customerEmail) {
      return res.status(400).json({ ok: false, error: "Customer Email is required." });
    }
    if (!customerPhone) {
      return res.status(400).json({ ok: false, error: "Mobile Number is required." });
    }

    const db = await getDb();

    // Verify customer is registered and logged in before allowing RFQ submission
    if (!customerId) {
      return res.status(401).json({
        ok: false,
        error: "Please register and sign in as a customer before submitting a request.",
      });
    }

    const registeredCustomer = await db.collection("customers").findOne({
      $or: [
        { id: customerId },
        { email: new RegExp(`^${customerEmail}$`, "i") },
      ],
    });

    if (!registeredCustomer) {
      return res.status(401).json({
        ok: false,
        error: "Customer account not found. Please register and log in first.",
      });
    }

    // Persist uploaded images or data URLs
    const rawMoodboard = Array.isArray(body.moodboardImages) ? body.moodboardImages : [];
    const rawVenueImgs = Array.isArray(body.venueImages) ? body.venueImages : [];

    const moodboardImages = (
      await Promise.all(
        rawMoodboard.map((u: unknown) =>
          typeof u === "string" ? persistDataUrlToUpload(u) : Promise.resolve("")
        )
      )
    ).filter(Boolean);

    const venueImages = (
      await Promise.all(
        rawVenueImgs.map((u: unknown) =>
          typeof u === "string" ? persistDataUrlToUpload(u) : Promise.resolve("")
        )
      )
    ).filter(Boolean);

    const rfqId = `RFQ-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;

    const dimensions = heightFt
      ? `${lengthFt}×${widthFt}×${heightFt} ft`
      : `${lengthFt}×${widthFt} ft`;

    const submittedAt = new Date().toISOString();

    const rfqDoc = {
      id: rfqId,
      customerId: customerId || `cust-guest-${Date.now()}`,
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
      heightFt: heightFt || null,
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

    // Automatic Service Radius Matching for Active & Admin-Approved Decorators
    const approvedDecorators = await db
      .collection("decorators")
      .find({ status: "Approved", active: { $ne: false } }, { projection: { _id: 0, password: 0 } })
      .toArray();

    const matchedDecorators: { decoratorId: string; studioName: string; distanceKm: number }[] = [];

    for (const dec of approvedDecorators) {
      const decId = typeof dec.id === "string" ? dec.id : "";
      if (!decId) continue;

      const radiusKm = Number(dec.serviceRadiusKm) > 0 ? Number(dec.serviceRadiusKm) : 25;
      const distanceKm = calculateVenueToDecoratorDistanceKm(
        { city, pincode, lat: venueLat, lng: venueLng },
        dec
      );

      if (distanceKm <= radiusKm) {
        // Prevent duplicate RFQ assignment to the same decorator
        const existingAssignment = await db.collection("rfq_assignments").findOne({
          rfqId,
          decoratorId: decId,
        });

        if (!existingAssignment) {
          await db.collection("rfq_assignments").insertOne({
            rfqId,
            decoratorId: decId,
            distanceKm,
            status: "Submitted",
            assignedAt: submittedAt,
          });
          matchedDecorators.push({
            decoratorId: decId,
            studioName: typeof dec.studioName === "string" ? dec.studioName : "Decorator Studio",
            distanceKm,
          });
        }
      }
    }

    return res.status(201).json({
      ok: true,
      rfq: rfqDoc,
      matchedCount: matchedDecorators.length,
      matchedDecorators,
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to submit Customer Request.",
    });
  }
});

// GET /api/rfqs — Fetch RFQs for a customer (with decorator quotes) OR matching RFQs assigned to a decorator
router.get("/", async (req: Request, res: Response) => {
  const decoratorId =
    (typeof req.query.decoratorId === "string" && req.query.decoratorId.trim()) ||
    (typeof req.headers["x-decorator-id"] === "string" && req.headers["x-decorator-id"].trim()) ||
    "";
  const customerId =
    typeof req.query.customerId === "string" ? req.query.customerId.trim() : "";
  const customerEmail =
    typeof req.query.customerEmail === "string" ? req.query.customerEmail.trim() : "";

  if (!decoratorId && !customerId && !customerEmail) {
    return res.status(401).json({
      ok: false,
      error: "Unauthorized: decoratorId or customerId/customerEmail is required.",
    });
  }

  try {
    const db = await getDb();

    // Customer view: return all RFQs sent by this logged-in customer along with decorator quotations & reply messages
    if (!decoratorId && (customerId || customerEmail)) {
      const escapedEmail = customerEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const emailRx = escapedEmail ? new RegExp(`^${escapedEmail}$`, "i") : null;
      const customerQuery: Record<string, unknown> = {};
      if (customerId && emailRx) {
        customerQuery.$or = [{ customerId }, { customerEmail: emailRx }];
      } else if (customerId) {
        customerQuery.customerId = customerId;
      } else if (emailRx) {
        customerQuery.customerEmail = emailRx;
      }

      const customerRfqs = await db
        .collection("rfqs")
        .find(customerQuery, { projection: { _id: 0 } })
        .sort({ submittedAt: -1 })
        .toArray();

      const rfqIds = customerRfqs.map((r) => r.id).filter(Boolean);
      const bidOrClauses: Record<string, unknown>[] = [];
      if (rfqIds.length > 0) bidOrClauses.push({ rfqId: { $in: rfqIds } });
      if (customerId) bidOrClauses.push({ customerId });
      if (emailRx) bidOrClauses.push({ customerEmail: emailRx });

      const [assignments, bids, decorators] = await Promise.all([
        rfqIds.length > 0
          ? db
              .collection("rfq_assignments")
              .find({ rfqId: { $in: rfqIds } }, { projection: { _id: 0 } })
              .toArray()
          : Promise.resolve([]),
        bidOrClauses.length > 0
          ? db
              .collection("bids")
              .find({ $or: bidOrClauses }, { projection: { _id: 0 } })
              .sort({ createdAt: -1 })
              .toArray()
          : Promise.resolve([]),
        db
          .collection("decorators")
          .find({}, { projection: { _id: 0, id: 1, studioName: 1, ownerName: 1, city: 1 } })
          .toArray(),
      ]);

      const decMap = new Map(decorators.map((d) => [d.id, d]));
      const assignmentCountMap = new Map<string, number>();
      for (const a of assignments) {
        assignmentCountMap.set(a.rfqId, (assignmentCountMap.get(a.rfqId) || 0) + 1);
      }

      const seenBidIds = new Set<string>();
      const enrichedQuotes: Record<string, unknown>[] = [];
      const quotesByRfq = new Map<string, Record<string, unknown>[]>();
      for (const bid of bids) {
        if (bid.id && seenBidIds.has(bid.id)) continue;
        if (bid.id) seenBidIds.add(bid.id);
        const dec = decMap.get(bid.decoratorId);
        const enriched = {
          ...bid,
          decoratorName:
            bid.decoratorName ||
            (typeof dec?.studioName === "string" ? dec.studioName : "") ||
            bid.decoratorId,
          decoratorCity: typeof dec?.city === "string" ? dec.city : "",
        };
        enrichedQuotes.push(enriched);
        if (bid.rfqId) {
          const list = quotesByRfq.get(bid.rfqId) || [];
          list.push(enriched);
          quotesByRfq.set(bid.rfqId, list);
        }
      }

      const enrichedRfqs = customerRfqs.map((r) => ({
        ...r,
        matchedCount: assignmentCountMap.get(r.id) || 0,
        quotes: quotesByRfq.get(r.id) || [],
      }));

      return res.json({ ok: true, rfqs: enrichedRfqs, quotes: enrichedQuotes });
    }

    // Verify decorator exists and is authorized
    const decorator = await db
      .collection("decorators")
      .findOne({ id: decoratorId }, { projection: { _id: 0, id: 1, status: 1 } });

    if (!decorator) {
      return res.status(403).json({
        ok: false,
        error: "Forbidden: Decorator account not found.",
      });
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
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to load Lead Inbox.",
    });
  }
});

export default router;
