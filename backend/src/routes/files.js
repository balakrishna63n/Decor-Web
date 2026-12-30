import { Router } from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import multer from "multer";
import { config } from "../config/env.js";
import { deleteFromCloudinary, getSignedPrivateUrl } from "../lib/cloudinary.js";
import { getDb } from "../lib/mongodb.js";
import { AppError, sendError } from "../lib/errors.js";
import {
  ALLOWED_MIMES,
  MIME_MAP,
  SAFE_IMAGE_MIMES,
  sanitizeDownloadName,
  saveBufferToUploads,
} from "../lib/uploads.js";
import { authenticate, resolveUserFromRequest } from "../middleware/auth.js";

const router = Router();

const REGISTRATION_TOKEN_PURPOSE = "decorator_registration_upload";
const REGISTRATION_TOKEN_TTL = "15m";
const TOKEN_WINDOW_MS = 15 * 60 * 1000;
const MAX_TOKENS_PER_WINDOW = 10;
const MAX_REG_UPLOADS_PER_WINDOW = 25;
const REGISTRATION_MAX_UPLOAD_MB = Math.min(config.maxUploadMb, 10);

// Lightweight in-memory sliding-window rate limiter (per IP) for registration upload flows
const tokenRateMap = new Map();
const uploadRateMap = new Map();

function checkRateLimit(store, key, maxRequests, windowMs) {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}

function verifyRegistrationUploadToken(token) {
  if (!token || typeof token !== "string") return null;
  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    if (decoded?.purpose !== REGISTRATION_TOKEN_PURPOSE || !decoded?.jti) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.maxUploadMb * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const mime = String(file.mimetype || "").toLowerCase().trim();
    const normalized = mime === "image/jpg" ? "image/jpeg" : mime;
    if (!ALLOWED_MIMES.has(normalized)) {
      return cb(
        new AppError(
          400,
          "INVALID_FILE_TYPE",
          "Only JPG, JPEG, PNG, WEBP, and PDF files are allowed."
        )
      );
    }
    return cb(null, true);
  },
});

// Middleware: require EITHER authenticated user JWT OR a valid short-lived registration upload token
async function requireUploadAuth(req, res, next) {
  try {
    const user = await resolveUserFromRequest(req);
    if (user) {
      req.user = user;
      req.uploadActor = user.id;
      req.isRegistrationUpload = false;
      return next();
    }

    const regToken = req.headers["x-upload-token"];
    const decodedReg = verifyRegistrationUploadToken(regToken);
    if (decodedReg) {
      const ip = getClientIp(req);
      const allowedByIp = checkRateLimit(
        uploadRateMap,
        `ip:${ip}`,
        MAX_REG_UPLOADS_PER_WINDOW,
        TOKEN_WINDOW_MS
      );
      const allowedByToken = checkRateLimit(
        uploadRateMap,
        `tok:${decodedReg.jti}`,
        MAX_REG_UPLOADS_PER_WINDOW,
        TOKEN_WINDOW_MS
      );
      if (!allowedByIp || !allowedByToken) {
        return sendError(
          res,
          429,
          "RATE_LIMITED",
          "Too many upload attempts. Please wait a few minutes and try again."
        );
      }
      req.uploadActor = `registration:${decodedReg.jti}`;
      req.isRegistrationUpload = true;
      return next();
    }

    return sendError(
      res,
      401,
      "AUTH_REQUIRED",
      "Authentication or a valid registration upload token is required to upload files."
    );
  } catch (err) {
    return next(err);
  }
}

// POST /api/v1/files/registration-token
// Issues a short-lived (15 min), rate-limited, purpose-scoped upload token for public decorator registration.
router.post("/registration-token", (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(tokenRateMap, `tokreq:${ip}`, MAX_TOKENS_PER_WINDOW, TOKEN_WINDOW_MS)) {
    return sendError(
      res,
      429,
      "RATE_LIMITED",
      "Too many upload token requests. Please try again later."
    );
  }

  const jti = crypto.randomBytes(8).toString("hex");
  const uploadToken = jwt.sign(
    { purpose: REGISTRATION_TOKEN_PURPOSE, jti },
    config.jwtSecret,
    { expiresIn: REGISTRATION_TOKEN_TTL }
  );

  return res.status(201).json({
    ok: true,
    uploadToken,
    expiresIn: REGISTRATION_TOKEN_TTL,
    allowedTypes: ["jpg", "jpeg", "png", "webp", "pdf"],
    maxSizeMb: REGISTRATION_MAX_UPLOAD_MB,
  });
});

// POST /api/v1/files
router.post("/", requireUploadAuth, upload.single("file"), async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) {
      return sendError(res, 400, "VALIDATION_ERROR", "No file provided.");
    }

    if (req.isRegistrationUpload && file.size > REGISTRATION_MAX_UPLOAD_MB * 1024 * 1024) {
      return sendError(
        res,
        413,
        "FILE_TOO_LARGE",
        `Registration uploads cannot exceed ${REGISTRATION_MAX_UPLOAD_MB} MB.`
      );
    }

    const originalExt = file.originalname.includes(".")
      ? file.originalname.split(".").pop().toLowerCase()
      : "";

    // Ignore any user-supplied publicId/url/storageProvider; accept only known folder keys
    const requestedFolder = typeof req.body?.folder === "string" ? req.body.folder.trim() : "";
    const allowedFolderKey = [
      "banners",
      "gallery",
      "before-after",
      "documents",
      "categories",
      "packages",
      "profiles",
      "rfqs",
    ].includes(requestedFolder)
      ? requestedFolder
      : req.isRegistrationUpload && originalExt === "pdf"
      ? "documents"
      : "";

    const saved = await saveBufferToUploads({
      buffer: file.buffer,
      ext: originalExt,
      originalName: file.originalname,
      mimeType: file.mimetype,
      uploadedBy: req.uploadActor || "",
      folderKey: allowedFolderKey,
      visibility: allowedFolderKey === "documents" || originalExt === "pdf" ? "private" : "",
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

// GET /api/v1/files/:fileId (supports both Cloudinary and legacy MongoDB records)
router.get("/:fileId", async (req, res, next) => {
  try {
    const { fileId } = req.params;
    const db = await getDb();
    const meta = await db.collection("files").findOne({ id: fileId });

    if (!meta) {
      return sendError(res, 404, "NOT_FOUND", "File not found.");
    }

    const isCloudinaryRecord = meta.storageProvider === "cloudinary" && Boolean(meta.publicId);
    const isPrivateFile =
      meta.visibility === "private" ||
      meta.resourceType === "raw" ||
      String(meta.mimeType || "").toLowerCase() === "application/pdf";

    // Enforce authorization for private PDFs/documents on both Cloudinary and legacy records
    if (isPrivateFile) {
      const user = await resolveUserFromRequest(req);
      if (!user) {
        return sendError(res, 401, "UNAUTHORIZED", "Authentication required to access this document.");
      }
      const isAuthorized =
        user.role === "admin" || (meta.uploadedBy && meta.uploadedBy === user.id);
      if (!isAuthorized) {
        return sendError(res, 403, "FORBIDDEN", "Not authorized to access this document.");
      }
    }

    if (isCloudinaryRecord) {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");

      if (isPrivateFile) {
        const signedUrl = getSignedPrivateUrl({
          publicId: meta.publicId,
          resourceType: meta.resourceType || "raw",
          deliveryType: meta.deliveryType || "authenticated",
          format: meta.format || "",
        });
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader("Referrer-Policy", "no-referrer");
        return res.redirect(302, signedUrl);
      }

      if (!meta.secureUrl || !String(meta.secureUrl).startsWith("https://")) {
        return sendError(res, 404, "NOT_FOUND", "File delivery URL unavailable.");
      }
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.redirect(302, meta.secureUrl);
    }

    // Legacy MongoDB binary storage retrieval (preserved 100%)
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
    const rawMime = String(meta.mimeType || "").toLowerCase().split(";")[0].trim();
    const candidateMime = rawMime === "image/jpg" ? "image/jpeg" : rawMime || MIME_MAP[ext] || "";

    // Never serve unsafe stored MIME types (e.g., legacy SVG/HTML) as executable content
    const safeMime = ALLOWED_MIMES.has(candidateMime)
      ? candidateMime
      : "application/octet-stream";
    const isSafeRasterImage = SAFE_IMAGE_MIMES.has(safeMime);
    const downloadName = sanitizeDownloadName(meta.originalName || meta.fileName || "file");

    res.setHeader("Content-Type", safeMime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
    res.setHeader(
      "Content-Disposition",
      `${isSafeRasterImage ? "inline" : "attachment"}; filename="${downloadName}"`
    );
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.setHeader(
      "Cache-Control",
      isPrivateFile ? "private, no-store" : "public, max-age=31536000, immutable"
    );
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

    if (meta.storageProvider === "cloudinary" && meta.publicId) {
      await deleteFromCloudinary({
        publicId: meta.publicId,
        resourceType: meta.resourceType || "image",
        deliveryType: meta.deliveryType || "upload",
      });
    }

    await db.collection("files").deleteOne({ id: fileId });
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
