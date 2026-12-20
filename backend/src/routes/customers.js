import { Router } from "express";
import { getDb } from "../lib/mongodb.js";
import { escapeRegex, sendError } from "../lib/errors.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate);

// GET /api/v1/customers/:customerId/rfqs
router.get("/:customerId/rfqs", async (req, res, next) => {
  try {
    const { customerId } = req.params;
    if (req.user.role !== "admin" && req.user.id !== customerId) {
      return sendError(res, 403, "FORBIDDEN", "You can only view your own RFQs.");
    }

    const db = await getDb();
    const customer = await db
      .collection("customers")
      .findOne({ id: customerId }, { projection: { _id: 0, email: 1 } });

    const emailRx = customer?.email
      ? new RegExp(`^${escapeRegex(customer.email)}$`, "i")
      : null;

    const query = emailRx
      ? { $or: [{ customerId }, { customerEmail: emailRx }] }
      : { customerId };

    const customerRfqs = await db
      .collection("rfqs")
      .find(query, { projection: { _id: 0 } })
      .sort({ submittedAt: -1 })
      .toArray();

    const rfqIds = customerRfqs.map((r) => r.id).filter(Boolean);
    const bidOrClauses = [];
    if (rfqIds.length > 0) bidOrClauses.push({ rfqId: { $in: rfqIds } });
    bidOrClauses.push({ customerId });
    if (emailRx) bidOrClauses.push({ customerEmail: emailRx });

    const [assignments, bids, decorators] = await Promise.all([
      rfqIds.length > 0
        ? db
            .collection("rfq_assignments")
            .find({ rfqId: { $in: rfqIds } }, { projection: { _id: 0 } })
            .toArray()
        : Promise.resolve([]),
      db
        .collection("bids")
        .find({ $or: bidOrClauses }, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .toArray(),
      db
        .collection("decorators")
        .find({}, { projection: { _id: 0, id: 1, studioName: 1, ownerName: 1, city: 1 } })
        .toArray(),
    ]);

    const decMap = new Map(decorators.map((d) => [d.id, d]));
    const assignmentCountMap = new Map();
    for (const a of assignments) {
      assignmentCountMap.set(a.rfqId, (assignmentCountMap.get(a.rfqId) || 0) + 1);
    }

    const seenBidIds = new Set();
    const enrichedQuotes = [];
    const quotesByRfq = new Map();

    for (const bid of bids) {
      if (bid.id && seenBidIds.has(bid.id)) continue;
      if (bid.id) seenBidIds.add(bid.id);
      const dec = decMap.get(bid.decoratorId);
      const enriched = {
        ...bid,
        decoratorName: bid.decoratorName || dec?.studioName || bid.decoratorId,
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
  } catch (err) {
    return next(err);
  }
});

export default router;
