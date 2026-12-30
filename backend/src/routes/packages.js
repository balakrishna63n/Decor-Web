import { Router } from "express";
import { getDb } from "../lib/mongodb.js";
import { sendError } from "../lib/errors.js";
import { persistDataUrlToUpload, persistImageList } from "../lib/uploads.js";
import { packageUpdateSchema, parseBody } from "../lib/validators.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

// GET /api/v1/packages (public)
router.get("/", async (req, res, next) => {
  try {
    const decoratorId = typeof req.query.decoratorId === "string" ? req.query.decoratorId.trim() : "";
    const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
    const maxBudget = typeof req.query.maxBudget === "string" ? req.query.maxBudget.trim() : "";

    const query = {};
    if (decoratorId) query.decoratorId = decoratorId;
    if (category && category !== "all") query.category = category;
    if (maxBudget && !Number.isNaN(Number(maxBudget))) {
      query.price = { $lte: Number(maxBudget) };
    }

    const db = await getDb();
    const packages = await db
      .collection("packages")
      .find(query, { projection: { _id: 0 } })
      .toArray();

    return res.json({ ok: true, packages });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/v1/packages/:packageId
router.put("/:packageId", authenticate, async (req, res, next) => {
  try {
    const { packageId } = req.params;
    const db = await getDb();
    const existing = await db.collection("packages").findOne({ id: packageId });
    if (!existing) {
      return sendError(res, 404, "NOT_FOUND", "Package not found.");
    }

    const allowed = req.user.role === "admin" || existing.decoratorId === req.user.id;
    if (!allowed) {
      return sendError(res, 403, "FORBIDDEN", "Not authorized to update this package.");
    }

    const updates = parseBody(packageUpdateSchema, req.body?.updates || req.body || {});
    if (Array.isArray(updates.photos)) {
      updates.photos = await persistImageList(updates.photos, existing.decoratorId || req.user.id);
    }
    if (typeof updates.image === "string") {
      updates.image = await persistDataUrlToUpload(
        updates.image,
        "",
        existing.decoratorId || req.user.id
      );
    }
    updates.updatedAt = new Date().toISOString();

    await db.collection("packages").updateOne({ id: packageId }, { $set: updates });
    const updated = await db
      .collection("packages")
      .findOne({ id: packageId }, { projection: { _id: 0 } });
    return res.json({ ok: true, pkg: updated });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/v1/packages/:packageId
router.delete("/:packageId", authenticate, async (req, res, next) => {
  try {
    const { packageId } = req.params;
    const db = await getDb();
    const existing = await db.collection("packages").findOne({ id: packageId });
    if (!existing) {
      return sendError(res, 404, "NOT_FOUND", "Package not found.");
    }

    const allowed = req.user.role === "admin" || existing.decoratorId === req.user.id;
    if (!allowed) {
      return sendError(res, 403, "FORBIDDEN", "Not authorized to delete this package.");
    }

    await db.collection("packages").deleteOne({ id: packageId });
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
