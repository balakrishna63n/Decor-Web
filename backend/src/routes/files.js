import { Router } from "express";
import multer from "multer";
import { config } from "../config/env.js";
import { getDb } from "../lib/mongodb.js";
import { sendError } from "../lib/errors.js";
import { MIME_MAP, saveBufferToUploads } from "../lib/uploads.js";
import { authenticate, optionalAuth } from "../middleware/auth.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.maxUploadMb * 1024 * 1024,
  },
});

// POST /api/v1/files
router.post("/", optionalAuth, upload.single("file"), async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) {
      return sendError(res, 400, "VALIDATION_ERROR", "No file provided.");
    }

    const originalExt = file.originalname.split(".").pop() || "";
    const mimeExt = file.mimetype.includes("pdf")
      ? "pdf"
      : file.mimetype.includes("png")
      ? "png"
      : file.mimetype.includes("webp")
      ? "webp"
      : "jpg";
    const ext = originalExt || mimeExt;

    const saved = await saveBufferToUploads({
      buffer: file.buffer,
      ext,
      originalName: file.originalname,
      mimeType: file.mimetype,
      uploadedBy: req.user?.id || "",
    });

    return res.status(201).json({
      ok: true,
      id: saved.id,
      url: saved.url,
      fileName: saved.originalName,
      file: saved,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/files/:fileId
router.get("/:fileId", async (req, res, next) => {
  try {
    const { fileId } = req.params;
    const db = await getDb();
    const meta = await db.collection("files").findOne({ id: fileId });

    if (!meta?.data) {
      return sendError(res, 404, "NOT_FOUND", "File not found.");
    }

    const buffer = Buffer.isBuffer(meta.data)
      ? meta.data
      : meta.data?.buffer
      ? Buffer.from(meta.data.buffer)
      : typeof meta.data === "string"
      ? Buffer.from(meta.data, "base64")
      : null;

    if (!buffer) {
      return sendError(res, 404, "NOT_FOUND", "File data unavailable.");
    }

    const ext = (meta.fileName || "").split(".").pop()?.toLowerCase() || "";
    res.setHeader(
      "Content-Type",
      meta.mimeType || MIME_MAP[ext] || "application/octet-stream"
    );
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return res.status(200).send(buffer);
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/v1/files/:fileId
router.delete("/:fileId", authenticate, async (req, res, next) => {
  try {
    const { fileId } = req.params;
    const db = await getDb();
    const meta = await db.collection("files").findOne({ id: fileId });
    if (!meta) {
      return sendError(res, 404, "NOT_FOUND", "File not found.");
    }

    const allowed =
      req.user.role === "admin" || (meta.uploadedBy && meta.uploadedBy === req.user.id);
    if (!allowed) {
      return sendError(res, 403, "FORBIDDEN", "Not authorized to delete this file.");
    }

    await db.collection("files").deleteOne({ id: fileId });
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
