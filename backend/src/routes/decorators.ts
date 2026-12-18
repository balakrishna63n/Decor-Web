import { Router, Request, Response } from "express";
import { getDb } from "../lib/mongodb";
import { requireAdminPermission } from "../lib/adminRbac";

const router = Router();

// GET /api/decorators
router.get("/", async (req: Request, res: Response) => {
  const city = typeof req.query.city === "string" ? req.query.city.trim() : "";
  const pincode = typeof req.query.pincode === "string" ? req.query.pincode.trim() : "";
  const eventDate = typeof req.query.eventDate === "string" ? req.query.eventDate.trim() : "";
  const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
  const budgetParam = typeof req.query.budget === "string" ? req.query.budget.trim() : "";
  const maxBudget = budgetParam && !Number.isNaN(Number(budgetParam)) ? Number(budgetParam) : null;

  try {
    const db = await getDb();
    const decoratorQuery: Record<string, unknown> = { status: "Approved" };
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
      db.collection("decorators").find(decoratorQuery, { projection: { _id: 0 } }).toArray(),
      db.collection("packages").find({}, { projection: { _id: 0 } }).toArray(),
      eventDate
        ? db
            .collection("decorator_availability")
            .find({ date: eventDate, status: "Blocked" }, { projection: { _id: 0, decoratorId: 1 } })
            .toArray()
        : Promise.resolve([]),
    ]);

    const blockedIds = new Set(blockedAvailability.map((a) => a.decoratorId));

    const results = decorators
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
          ...dec,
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

    return res.json({ ok: true, decorators: results });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

// PUT /api/decorators
router.put("/", async (req: Request, res: Response) => {
  const { id, status, reviewNote, updates } = req.body || {};
  try {
    const db = await getDb();

    if (updates && typeof updates === "object") {
      const existing = await db
        .collection("decorators")
        .findOne({ id }, { projection: { _id: 0, status: 1 } });

      if (!existing) {
        return res.status(404).json({ ok: false, error: "Decorator not found." });
      }

      if (existing.status !== "Approved") {
        return res.status(403).json({
          ok: false,
          error: "Profile editing is only allowed after Admin approval.",
        });
      }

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
      ] as const;

      const safeUpdates: Record<string, unknown> = {
        updatedAt: new Date().toISOString(),
      };
      for (const key of allowedKeys) {
        if (key in updates && updates[key] !== undefined) {
          safeUpdates[key] =
            typeof updates[key] === "string" ? updates[key].trim() : updates[key];
        }
      }

      await db.collection("decorators").updateOne({ id }, { $set: safeUpdates });
      const updated = await db
        .collection("decorators")
        .findOne({ id }, { projection: { _id: 0, password: 0 } });
      return res.json({ ok: true, decorator: updated });
    }

    if (req.headers["x-admin-id"] || req.headers["x-admin-email"]) {
      const admin = await requireAdminPermission(req, res, "decorator_kyc");
      if (!admin) return;
    }

    const updateFields: Record<string, unknown> = {
      status,
      reviewedAt: new Date().toISOString(),
    };
    if (typeof reviewNote === "string") {
      updateFields.reviewNote = reviewNote.trim();
    }
    await db.collection("decorators").updateOne({ id }, { $set: updateFields });
    return res.json({ ok: true });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

// PATCH /api/decorators
router.patch("/", async (req: Request, res: Response) => {
  const { id, action, docType, photoUrl } = req.body || {};
  try {
    if (req.headers["x-admin-id"] || req.headers["x-admin-email"]) {
      const perm = action === "delete_photo" ? "portfolio_verification" : "decorator_kyc";
      const admin = await requireAdminPermission(req, res, perm);
      if (!admin) return;
    }
    const db = await getDb();

    if (action === "delete_doc") {
      const unsetMap: Record<string, string> = {};
      if (docType === "gst") {
        unsetMap.gstCertFile = "";
        unsetMap.gstCertData = "";
      } else if (docType === "pan") {
        unsetMap.panCardFile = "";
        unsetMap.panCardData = "";
      } else if (docType === "aadhaar") {
        unsetMap.aadhaarCardFile = "";
        unsetMap.aadhaarCardData = "";
      }
      await db.collection("decorators").updateOne({ id }, { $set: unsetMap });
      return res.json({ ok: true });
    }

    if (action === "delete_photo" && typeof photoUrl === "string") {
      const dec = await db.collection("decorators").findOne({ id });
      if (dec) {
        const nextPrev = Array.isArray(dec.previousPhotos)
          ? dec.previousPhotos.filter((u: string) => u !== photoUrl)
          : [];
        const nextCat: Record<string, string[]> = {};
        if (dec.categoryPhotos && typeof dec.categoryPhotos === "object") {
          for (const [k, urls] of Object.entries(dec.categoryPhotos)) {
            if (Array.isArray(urls)) {
              nextCat[k] = urls.filter((u) => u !== photoUrl);
            }
          }
        }
        await db.collection("decorators").updateOne(
          { id },
          { $set: { previousPhotos: nextPrev, categoryPhotos: nextCat } }
        );
      }
      return res.json({ ok: true });
    }

    return res.status(400).json({ ok: false, error: "Invalid action" });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

// DELETE /api/decorators
router.delete("/", async (req: Request, res: Response) => {
  const { id } = req.body || {};
  try {
    const db = await getDb();
    await db.collection("decorators").deleteOne({ id });
    return res.json({ ok: true });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

export default router;
