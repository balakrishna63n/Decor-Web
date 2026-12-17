import { Router, Request, Response } from "express";
import { getDb } from "../lib/mongodb";
import { INITIAL_BOOKING, PACKAGES } from "../data/marketplace";

const router = Router();

// GET /api/store
router.get("/", async (_req: Request, res: Response) => {
  try {
    const db = await getDb();
    const [decorators, customers, packages, bookings, notifications] = await Promise.all([
      db.collection("decorators").find({}, { projection: { _id: 0 } }).toArray(),
      db.collection("customers").find({}, { projection: { _id: 0 } }).toArray(),
      db.collection("packages").find({}, { projection: { _id: 0 } }).toArray(),
      db.collection("bookings").find({ id: { $ne: "KL-8492" } }, { projection: { _id: 0 } }).toArray(),
      db.collection("notifications").find({}, { projection: { _id: 0 } }).toArray(),
    ]);

    if (packages.length === 0) {
      await db.collection("packages").insertMany(PACKAGES.map((p) => ({ ...p })));
    }

    const normalizedDecorators = decorators.map((dec) => {
      const catPhotos =
        dec.categoryPhotos && typeof dec.categoryPhotos === "object"
          ? Object.values(dec.categoryPhotos as Record<string, unknown[]>)
              .flat()
              .filter((u): u is string => typeof u === "string" && Boolean(u))
          : [];
      const prevPhotos =
        Array.isArray(dec.previousPhotos) && dec.previousPhotos.length > 0
          ? dec.previousPhotos
          : catPhotos;
      return {
        ...dec,
        previousPhotos: prevPhotos,
      };
    });

    return res.json({
      ok: true,
      decorators: normalizedDecorators,
      customers,
      packages: packages.length ? packages : PACKAGES,
      booking: bookings[0] || INITIAL_BOOKING,
      bookings,
      notifications,
    });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

export default router;
