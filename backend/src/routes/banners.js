import { Router } from "express";
import crypto from "crypto";
import { getDb } from "../lib/mongodb.js";
import { sendError } from "../lib/errors.js";
import { persistDataUrlToUpload } from "../lib/uploads.js";
import { authenticate, requireAdminPermission } from "../middleware/auth.js";

const router = Router();
const VALID_REDIRECT_TYPES = new Set(["category", "package", "decorator", "none"]);

function resolvePublicImageUrl(req, rawImage = "") {
  const img = String(rawImage || "").trim();
  if (!img) return "";
  if (img.startsWith("http://") || img.startsWith("https://") || img.startsWith("data:")) {
    return img;
  }
  const forwardedProto = req.get("x-forwarded-proto");
  const protocol = forwardedProto ? forwardedProto.split(",")[0].trim() : req.protocol || "http";
  const host = req.get("host");
  if (!host) return img;
  const normalizedPath = img.startsWith("/") ? img : `/${img}`;
  return `${protocol}://${host}${normalizedPath}`;
}

function formatPublicBanner(req, doc) {
  const redirectType = VALID_REDIRECT_TYPES.has(doc.redirectType) ? doc.redirectType : "none";
  const targetId = doc.targetId || "";
  const targetSlug = doc.targetSlug || "";
  const targetLabel = doc.targetLabel || "";

  return {
    id: doc.id,
    title: doc.title || "",
    image: doc.image || "",
    imageUrl: resolvePublicImageUrl(req, doc.image),
    redirectType,
    targetId,
    targetSlug,
    targetLabel,
    displayOrder: Number.isFinite(Number(doc.displayOrder)) ? Number(doc.displayOrder) : 0,
    active: doc.active !== false,
    navigation: {
      type: redirectType,
      targetId,
      targetSlug,
      label: targetLabel,
    },
  };
}

// GET /api/v1/banners (public — active banners sorted by displayOrder for mobile app)
router.get("/", async (req, res, next) => {
  try {
    const db = await getDb();
    const docs = await db
      .collection("banners")
      .find({ active: true }, { projection: { _id: 0 } })
      .sort({ displayOrder: 1, createdAt: -1 })
      .toArray();

    const banners = docs.map((doc) => formatPublicBanner(req, doc));
    return res.json({ ok: true, banners });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/banners/admin (admin only — all banners)
router.get(
  "/admin",
  authenticate,
  requireAdminPermission("category_management"),
  async (req, res, next) => {
    try {
      const db = await getDb();
      const docs = await db
        .collection("banners")
        .find({}, { projection: { _id: 0 } })
        .sort({ displayOrder: 1, createdAt: -1 })
        .toArray();

      const banners = docs.map((doc) => ({
        ...doc,
        imageUrl: resolvePublicImageUrl(req, doc.image),
      }));
      return res.json({ ok: true, banners });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/v1/banners (admin only)
router.post(
  "/",
  authenticate,
  requireAdminPermission("category_management"),
  async (req, res, next) => {
    try {
      const body = req.body || {};
      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (!title) {
        return sendError(res, 400, "VALIDATION_ERROR", "Banner title is required.");
      }

      const rawImage = typeof body.image === "string" ? body.image.trim() : "";
      if (!rawImage) {
        return sendError(res, 400, "VALIDATION_ERROR", "Banner image is required.");
      }

      const redirectType = VALID_REDIRECT_TYPES.has(body.redirectType)
        ? body.redirectType
        : "none";
      const targetId = typeof body.targetId === "string" ? body.targetId.trim() : "";
      if (redirectType !== "none" && !targetId) {
        return sendError(
          res,
          400,
          "VALIDATION_ERROR",
          `Please select a ${redirectType} target for the banner redirect.`
        );
      }

      const displayOrderNum = Number(body.displayOrder);
      const displayOrder = Number.isFinite(displayOrderNum) ? displayOrderNum : 1;
      const persistedImage = await persistDataUrlToUpload(rawImage, "", req.user.email, {
        folderKey: "banners",
      });
      const now = new Date().toISOString();

      const banner = {
        id: `bnr-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
        title,
        image: persistedImage,
        redirectType,
        targetId: redirectType === "none" ? "" : targetId,
        targetSlug:
          redirectType === "category" && typeof body.targetSlug === "string"
            ? body.targetSlug.trim()
            : "",
        targetLabel:
          redirectType !== "none" && typeof body.targetLabel === "string"
            ? body.targetLabel.trim()
            : "",
        displayOrder,
        active: body.active !== false,
        createdBy: req.user.email,
        createdAt: now,
        updatedAt: now,
      };

      const db = await getDb();
      await db.collection("banners").insertOne({ ...banner });
      return res.status(201).json({
        ok: true,
        banner: { ...banner, imageUrl: resolvePublicImageUrl(req, banner.image) },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/v1/banners/:bannerId (admin only)
router.put(
  "/:bannerId",
  authenticate,
  requireAdminPermission("category_management"),
  async (req, res, next) => {
    try {
      const { bannerId } = req.params;
      const body = req.body?.updates || req.body || {};
      const db = await getDb();
      const existing = await db.collection("banners").findOne({ id: bannerId });
      if (!existing) {
        return sendError(res, 404, "NOT_FOUND", "Banner not found.");
      }

      const updates = {
        updatedBy: req.user.email,
        updatedAt: new Date().toISOString(),
      };

      if (typeof body.title === "string") {
        const cleanTitle = body.title.trim();
        if (!cleanTitle) {
          return sendError(res, 400, "VALIDATION_ERROR", "Banner title cannot be empty.");
        }
        updates.title = cleanTitle;
      }

      if (typeof body.image === "string" && body.image.trim()) {
        updates.image = await persistDataUrlToUpload(body.image.trim(), "", req.user.email, {
          folderKey: "banners",
        });
      }

      if (body.redirectType !== undefined) {
        if (!VALID_REDIRECT_TYPES.has(body.redirectType)) {
          return sendError(res, 400, "VALIDATION_ERROR", "Invalid redirectType.");
        }
        updates.redirectType = body.redirectType;
        if (body.redirectType === "none") {
          updates.targetId = "";
          updates.targetSlug = "";
          updates.targetLabel = "";
        }
      }

      const nextType = updates.redirectType ?? existing.redirectType;
      if (nextType !== "none") {
        if (typeof body.targetId === "string") {
          updates.targetId = body.targetId.trim();
        }
        if (typeof body.targetSlug === "string") {
          updates.targetSlug = body.targetSlug.trim();
        }
        if (typeof body.targetLabel === "string") {
          updates.targetLabel = body.targetLabel.trim();
        }
        const finalTargetId = updates.targetId !== undefined ? updates.targetId : existing.targetId;
        if (!finalTargetId) {
          return sendError(
            res,
            400,
            "VALIDATION_ERROR",
            `Please select a ${nextType} target for the banner redirect.`
          );
        }
      }

      if (body.displayOrder !== undefined) {
        const num = Number(body.displayOrder);
        if (!Number.isFinite(num)) {
          return sendError(res, 400, "VALIDATION_ERROR", "displayOrder must be a number.");
        }
        updates.displayOrder = num;
      }

      if (typeof body.active === "boolean") {
        updates.active = body.active;
      }

      await db.collection("banners").updateOne({ id: bannerId }, { $set: updates });
      const updated = await db
        .collection("banners")
        .findOne({ id: bannerId }, { projection: { _id: 0 } });

      return res.json({
        ok: true,
        banner: { ...updated, imageUrl: resolvePublicImageUrl(req, updated.image) },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/v1/banners/:bannerId/status (admin only — activate/deactivate)
router.put(
  "/:bannerId/status",
  authenticate,
  requireAdminPermission("category_management"),
  async (req, res, next) => {
    try {
      const { bannerId } = req.params;
      if (typeof req.body?.active !== "boolean") {
        return sendError(res, 400, "VALIDATION_ERROR", "Boolean 'active' field is required.");
      }

      const db = await getDb();
      const result = await db.collection("banners").updateOne(
        { id: bannerId },
        {
          $set: {
            active: req.body.active,
            updatedBy: req.user.email,
            updatedAt: new Date().toISOString(),
          },
        }
      );
      if (result.matchedCount === 0) {
        return sendError(res, 404, "NOT_FOUND", "Banner not found.");
      }

      const updated = await db
        .collection("banners")
        .findOne({ id: bannerId }, { projection: { _id: 0 } });
      return res.json({
        ok: true,
        id: bannerId,
        active: req.body.active,
        banner: { ...updated, imageUrl: resolvePublicImageUrl(req, updated.image) },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/v1/banners/:bannerId (admin only)
router.delete(
  "/:bannerId",
  authenticate,
  requireAdminPermission("category_management"),
  async (req, res, next) => {
    try {
      const { bannerId } = req.params;
      const db = await getDb();
      const result = await db.collection("banners").deleteOne({ id: bannerId });
      if (result.deletedCount === 0) {
        return sendError(res, 404, "NOT_FOUND", "Banner not found.");
      }
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
