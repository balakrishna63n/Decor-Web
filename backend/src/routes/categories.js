import { Router } from "express";
import crypto from "crypto";
import { getDb } from "../lib/mongodb.js";
import { sendError } from "../lib/errors.js";
import { persistDataUrlToUpload } from "../lib/uploads.js";
import { categoryCreateSchema, categoryUpdateSchema, parseBody } from "../lib/validators.js";
import { authenticate, requireAdminPermission } from "../middleware/auth.js";

const router = Router();

// GET /api/v1/categories (public)
router.get("/", async (_req, res, next) => {
  try {
    const db = await getDb();
    const categories = await db
      .collection("categories")
      .find({}, { projection: { _id: 0 } })
      .toArray();
    return res.json({ ok: true, categories });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/categories (admin only)
router.post(
  "/",
  authenticate,
  requireAdminPermission("category_management"),
  async (req, res, next) => {
    try {
      const body = parseBody(categoryCreateSchema, req.body);

      const slug =
        body.slug && body.slug.trim()
          ? body.slug
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-+|-+$/g, "")
          : body.label
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-+|-+$/g, "");

      const persistedImage =
        typeof body.image === "string"
          ? await persistDataUrlToUpload(body.image, "", req.user.email)
          : "";

      const category = {
        id:
          typeof body.id === "string" && body.id.trim()
            ? body.id.trim()
            : `${slug}-${crypto.randomBytes(2).toString("hex")}`,
        slug,
        label: body.label.trim(),
        image: persistedImage,
        active: body.active !== false,
        createdBy: req.user.email,
        createdAt: new Date().toISOString(),
      };

      const db = await getDb();
      await db.collection("categories").insertOne({ ...category });
      return res.status(201).json({ ok: true, category });
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/v1/categories/:categoryId (admin only)
router.put(
  "/:categoryId",
  authenticate,
  requireAdminPermission("category_management"),
  async (req, res, next) => {
    try {
      const { categoryId } = req.params;
      const updates = parseBody(categoryUpdateSchema, req.body?.updates || req.body || {});
      if (typeof updates.label === "string") {
        const cleanLabel = updates.label.trim();
        if (!cleanLabel) {
          return sendError(res, 400, "VALIDATION_ERROR", "Category label is required.");
        }
        updates.label = cleanLabel;
      }
      if (typeof updates.slug === "string") {
        const cleanSlug = updates.slug
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
        if (!cleanSlug) {
          return sendError(res, 400, "VALIDATION_ERROR", "Valid category slug is required.");
        }
        updates.slug = cleanSlug;
      }
      if (typeof updates.image === "string") {
        updates.image = await persistDataUrlToUpload(updates.image, "", req.user.email);
      }
      updates.updatedAt = new Date().toISOString();
      updates.updatedBy = req.user.email;

      const db = await getDb();
      const result = await db
        .collection("categories")
        .updateOne({ id: categoryId }, { $set: updates });
      if (result.matchedCount === 0) {
        return sendError(res, 404, "NOT_FOUND", "Category not found.");
      }
      const updatedCategory = await db
        .collection("categories")
        .findOne({ id: categoryId }, { projection: { _id: 0 } });
      return res.json({ ok: true, updates, category: updatedCategory });
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/v1/categories/:categoryId (admin only)
router.delete(
  "/:categoryId",
  authenticate,
  requireAdminPermission("category_management"),
  async (req, res, next) => {
    try {
      const { categoryId } = req.params;
      const db = await getDb();
      const result = await db.collection("categories").deleteOne({ id: categoryId });
      if (result.deletedCount === 0) {
        return sendError(res, 404, "NOT_FOUND", "Category not found.");
      }
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
