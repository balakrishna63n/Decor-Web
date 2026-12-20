import { Router } from "express";
import { getDb } from "../lib/mongodb.js";
import { getPlatformSettings } from "../lib/settings.js";

const router = Router();

// GET /api/v1/bootstrap — Public-safe catalog bootstrap ONLY.
// NEVER exposes customer PII, admin accounts, KYC docs, bank details, or private bookings.
router.get("/", async (_req, res, next) => {
  try {
    const db = await getDb();
    const [decorators, packages, categories, settings] = await Promise.all([
      db
        .collection("decorators")
        .find(
          { status: "Approved", active: { $ne: false } },
          {
            projection: {
              _id: 0,
              password: 0,
              gstCertData: 0,
              panCardData: 0,
              aadhaarCardData: 0,
              bankAccountNumber: 0,
              bankAccountName: 0,
              ifsc: 0,
              aadhaar: 0,
              pan: 0,
            },
          }
        )
        .toArray(),
      db.collection("packages").find({}, { projection: { _id: 0 } }).toArray(),
      db.collection("categories").find({ active: { $ne: false } }, { projection: { _id: 0 } }).toArray(),
      getPlatformSettings(),
    ]);

    const normalizedDecorators = decorators.map((dec) => {
      const catPhotos =
        dec.categoryPhotos && typeof dec.categoryPhotos === "object"
          ? Object.values(dec.categoryPhotos)
              .flat()
              .filter((u) => typeof u === "string" && Boolean(u))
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
      packages,
      categories,
      publicSettings: {
        advancePct: settings.advancePct,
        balancePct: settings.balancePct,
        gstPct: settings.gstPct,
      },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
