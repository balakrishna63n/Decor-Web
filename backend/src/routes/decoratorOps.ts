import { Router, Request, Response } from "express";
import { getDb } from "../lib/mongodb";
import { PACKAGES } from "../data/marketplace";

const router = Router();

// GET /api/decorator-ops
router.get("/", async (req: Request, res: Response) => {
  const decoratorId = typeof req.query.decoratorId === "string" && req.query.decoratorId ? req.query.decoratorId : "d1";

  try {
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
      db.collection("decorators").findOne({ id: decoratorId }, { projection: { _id: 0, password: 0 } }),
      db.collection("packages").find({ decoratorId }, { projection: { _id: 0 } }).toArray(),
      db.collection("decorator_availability").find({ decoratorId }, { projection: { _id: 0 } }).toArray(),
      db.collection("decorator_capacity").findOne({ decoratorId }, { projection: { _id: 0 } }),
      db.collection("rfq_assignments").find({ decoratorId }, { projection: { _id: 0 } }).sort({ assignedAt: -1 }).toArray(),
      db.collection("bids").find({ decoratorId }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
      db.collection("bookings").find({ decoratorId, id: { $ne: "KL-8492" } }, { projection: { _id: 0 } }).toArray(),
      db.collection("gps_checkins").find({ decoratorId }, { projection: { _id: 0 } }).toArray(),
      db.collection("before_after_photos").find({ decoratorId }, { projection: { _id: 0 } }).toArray(),
      db.collection("signoffs").find({ decoratorId }, { projection: { _id: 0 } }).toArray(),
      db.collection("teardowns").find({ decoratorId }, { projection: { _id: 0 } }).toArray(),
    ]);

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

    const normalizedDecorator = decorator
      ? (() => {
          const catPhotos =
            decorator.categoryPhotos && typeof decorator.categoryPhotos === "object"
              ? Object.values(decorator.categoryPhotos as Record<string, unknown[]>)
                  .flat()
                  .filter((u): u is string => typeof u === "string" && Boolean(u))
              : [];
          const prevPhotos =
            Array.isArray(decorator.previousPhotos) && decorator.previousPhotos.length > 0
              ? decorator.previousPhotos
              : catPhotos;
          return { ...decorator, previousPhotos: prevPhotos };
        })()
      : null;

    const maxEventsPerDay = capacityDoc?.maxEventsPerDay ?? 2;
    const blockedDates = availability
      .map((a) => (typeof a.date === "string" ? a.date : ""))
      .filter(Boolean);
    const bookedCountByDate: Record<string, number> = {};
    for (const b of bookings) {
      const d = typeof b.eventDate === "string" && b.eventDate ? b.eventDate : typeof b.date === "string" ? b.date : "";
      if (d) {
        bookedCountByDate[d] = (bookedCountByDate[d] || 0) + 1;
      }
    }

    return res.json({
      ok: true,
      decorator: normalizedDecorator,
      packages: packages.length ? packages : PACKAGES.filter((p) => p.decoratorId === decoratorId),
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
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : "Database error while processing decorator operation.",
    });
  }
});

// POST /api/decorator-ops
router.post("/", async (req: Request, res: Response) => {
  const { action, payload } = req.body || {};

  try {
    const db = await getDb();

    if (action === "save_onboarding") {
      await db
        .collection("decorators")
        .updateOne({ id: payload.id }, { $set: payload }, { upsert: true });
      return res.json({ ok: true, data: payload });
    }

    if (action === "toggle_availability") {
      const existing = await db.collection("decorator_availability").findOne({
        decoratorId: payload.decoratorId,
        date: payload.date,
      });
      if (existing) {
        await db.collection("decorator_availability").deleteOne({
          decoratorId: payload.decoratorId,
          date: payload.date,
        });
        return res.json({ ok: true, removed: true });
      }
      await db.collection("decorator_availability").insertOne({ ...payload });
      return res.json({ ok: true, data: payload });
    }

    if (action === "set_capacity") {
      await db
        .collection("decorator_capacity")
        .updateOne(
          { decoratorId: payload.decoratorId },
          { $set: { maxEventsPerDay: payload.maxEventsPerDay } },
          { upsert: true }
        );
      return res.json({ ok: true, data: payload });
    }

    if (action === "submit_quote") {
      if (!payload?.rfqId || !payload?.decoratorId) {
        return res.status(400).json({
          ok: false,
          error: "rfqId and decoratorId are required to submit a quotation.",
        });
      }
      const [dec, rfqDoc] = await Promise.all([
        db.collection("decorators").findOne(
          { id: payload.decoratorId },
          { projection: { _id: 0, studioName: 1 } }
        ),
        db.collection("rfqs").findOne(
          { id: payload.rfqId },
          { projection: { _id: 0, customerId: 1, customerEmail: 1, customerName: 1 } }
        ),
      ]);
      const quoteDoc = {
        ...payload,
        customerId: payload.customerId || rfqDoc?.customerId || "",
        customerEmail: payload.customerEmail || rfqDoc?.customerEmail || "",
        decoratorName:
          payload.decoratorName ||
          (typeof dec?.studioName === "string" ? dec.studioName : "") ||
          payload.decoratorId,
        createdAt: payload.createdAt || new Date().toISOString(),
      };
      await db.collection("bids").insertOne({ ...quoteDoc });
      await db
        .collection("rfq_assignments")
        .updateOne(
          { rfqId: quoteDoc.rfqId, decoratorId: quoteDoc.decoratorId },
          { $set: { status: "Quoted" } }
        );
      await db
        .collection("rfqs")
        .updateOne(
          { id: quoteDoc.rfqId, status: "Submitted" },
          { $set: { status: "Quoted" } }
        );
      return res.json({ ok: true, data: quoteDoc });
    }

    if (action === "accept_quote") {
      const { quoteId, rfqId } = payload || {};
      if (quoteId) {
        await db
          .collection("bids")
          .updateOne({ id: quoteId }, { $set: { status: "Accepted", acceptedAt: new Date().toISOString() } });
      }
      if (rfqId) {
        await db
          .collection("rfqs")
          .updateOne({ id: rfqId }, { $set: { status: "Accepted" } });
      }
      return res.json({ ok: true, data: payload });
    }

    if (action === "lock_and_confirm_booking") {
      await db
        .collection("bookings")
        .updateOne({ id: payload.id }, { $set: payload }, { upsert: true });
      return res.json({ ok: true, data: payload });
    }

    if (action === "gps_checkin") {
      await db.collection("gps_checkins").insertOne({ ...payload });
      return res.json({ ok: true, data: payload });
    }

    if (action === "upload_photo") {
      await db.collection("before_after_photos").insertOne({ ...payload });
      return res.json({ ok: true, data: payload });
    }

    if (action === "customer_signoff") {
      await db.collection("signoffs").insertOne({ ...payload });
      await db
        .collection("bookings")
        .updateOne({ id: payload.bookingId }, { $set: { status: "Settled" } });
      return res.json({ ok: true, data: payload });
    }

    if (action === "confirm_teardown") {
      await db.collection("teardowns").insertOne({ ...payload });
      await db
        .collection("bookings")
        .updateOne({ id: payload.bookingId }, { $set: { status: "Closed" } });
      return res.json({ ok: true, data: payload });
    }

    return res.status(400).json({ ok: false, error: "Unknown action" });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : "Database error while processing decorator operation.",
    });
  }
});

export default router;
