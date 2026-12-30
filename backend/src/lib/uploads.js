import crypto from "crypto";
import { Binary } from "mongodb";
import { config } from "../config/env.js";
import {
  deleteFromCloudinary,
  getActiveStorageProvider,
  uploadBufferToCloudinary,
} from "./cloudinary.js";
import { AppError } from "./errors.js";
import { getDb } from "./mongodb.js";

// Strict allowlist: NO SVG, HTML, JS, XML, or executable formats
export const MIME_MAP = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

export const SAFE_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
export const ALLOWED_EXTS = new Set(["jpg", "jpeg", "png", "webp", "pdf"]);

const BLOCKED_EXTS = new Set([
  "svg",
  "svgz",
  "html",
  "htm",
  "xhtml",
  "xml",
  "js",
  "mjs",
  "cjs",
  "ts",
  "jsx",
  "tsx",
  "php",
  "sh",
  "bat",
  "cmd",
  "exe",
  "dll",
  "json",
]);

function normalizeMime(mime = "") {
  const m = String(mime || "").trim().toLowerCase().split(";")[0].trim();
  if (m === "image/jpg") return "image/jpeg";
  return m;
}

function getExtFromMime(mime = "") {
  const m = normalizeMime(mime);
  if (m === "image/png") return "png";
  if (m === "image/webp") return "webp";
  if (m === "application/pdf") return "pdf";
  if (m === "image/jpeg") return "jpg";
  return "";
}

function detectMimeFromMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return "";

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // WEBP: "RIFF".... "WEBP"
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  // PDF: "%PDF-"
  if (buffer.length >= 5 && buffer.toString("ascii", 0, 5) === "%PDF-") {
    return "application/pdf";
  }

  return "";
}

function hasDangerousMarkupPrefix(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return false;
  const sample = buffer.subarray(0, Math.min(buffer.length, 512)).toString("utf8").trimStart().toLowerCase();
  return (
    sample.startsWith("<svg") ||
    sample.startsWith("<?xml") ||
    sample.startsWith("<!doctype html") ||
    sample.startsWith("<html") ||
    sample.startsWith("<script")
  );
}

export function validateUploadFile({ buffer, originalName = "", mimeType = "", ext = "" }) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError(400, "INVALID_FILE", "Empty file cannot be uploaded.");
  }

  const maxBytes = config.maxUploadMb * 1024 * 1024;
  if (buffer.length > maxBytes) {
    throw new AppError(413, "FILE_TOO_LARGE", `File exceeds maximum allowed size (${config.maxUploadMb} MB).`);
  }

  if (hasDangerousMarkupPrefix(buffer)) {
    throw new AppError(
      400,
      "INVALID_FILE_TYPE",
      "SVG, HTML, XML, and script files are not allowed."
    );
  }

  const nameExt = originalName.includes(".")
    ? originalName.split(".").pop().toLowerCase().trim()
    : "";
  const rawExt = String(ext || nameExt || "").replace(/[^a-z0-9]/gi, "").toLowerCase();

  if (BLOCKED_EXTS.has(nameExt) || BLOCKED_EXTS.has(rawExt)) {
    throw new AppError(
      400,
      "INVALID_FILE_TYPE",
      "Only JPG, JPEG, PNG, WEBP, and PDF files are allowed."
    );
  }

  const normalizedMime = normalizeMime(mimeType);
  if (normalizedMime && !ALLOWED_MIMES.has(normalizedMime)) {
    throw new AppError(
      400,
      "INVALID_FILE_TYPE",
      "Unsupported file type. Only JPG, JPEG, PNG, WEBP, and PDF files are allowed."
    );
  }

  const detectedMime = detectMimeFromMagicBytes(buffer);
  if (!detectedMime || !ALLOWED_MIMES.has(detectedMime)) {
    throw new AppError(
      400,
      "INVALID_FILE_TYPE",
      "File content does not match a valid JPG, PNG, WEBP, or PDF file."
    );
  }

  if (normalizedMime && normalizedMime !== detectedMime) {
    throw new AppError(
      400,
      "INVALID_FILE_TYPE",
      "File MIME type does not match actual file content."
    );
  }

  if (rawExt && (!ALLOWED_EXTS.has(rawExt) || MIME_MAP[rawExt] !== detectedMime)) {
    throw new AppError(
      400,
      "INVALID_FILE_TYPE",
      "File extension does not match actual file content."
    );
  }

  const safeExt =
    rawExt === "jpeg" && detectedMime === "image/jpeg" ? "jpeg" : getExtFromMime(detectedMime);

  return {
    safeExt,
    safeMime: detectedMime,
  };
}

function sanitizeBaseName(originalName = "") {
  if (!originalName) return "";
  const withoutExt = originalName.replace(/\.[^/.]+$/, "");
  return withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function sanitizeDownloadName(name = "file") {
  return String(name || "file")
    .replace(/[\r\n"\\/]+/g, "_")
    .replace(/[^\w.\- ]+/g, "_")
    .slice(0, 120);
}

export async function saveBufferToUploads({
  buffer,
  ext,
  originalName,
  mimeType,
  uploadedBy = "",
  folderKey = "",
  visibility = "",
}) {
  const { safeExt, safeMime } = validateUploadFile({ buffer, originalName, mimeType, ext });
  const base = sanitizeBaseName(originalName) || Date.now().toString(36);
  const fileId = `file-${crypto.randomBytes(8).toString("hex")}`;
  const fileName = `${base}-${fileId.slice(-6)}.${safeExt}`;
  const url = `/api/v1/files/${fileId}`;
  const now = new Date().toISOString();
  const provider = getActiveStorageProvider();

  const db = await getDb();

  if (provider === "cloudinary") {
    const uploaded = await uploadBufferToCloudinary({
      buffer,
      fileId,
      mimeType: safeMime,
      folderKey,
      visibility,
    });

    const metadata = {
      id: fileId,
      fileName,
      originalName: sanitizeDownloadName(originalName || fileName),
      mimeType: safeMime,
      size: uploaded.bytes || buffer.length,
      bytes: uploaded.bytes || buffer.length,
      url,
      uploadedBy,
      storageProvider: "cloudinary",
      publicId: uploaded.publicId,
      secureUrl: uploaded.secureUrl,
      resourceType: uploaded.resourceType,
      deliveryType: uploaded.deliveryType,
      format: uploaded.format || safeExt,
      width: uploaded.width,
      height: uploaded.height,
      folder: uploaded.folder,
      visibility: uploaded.visibility,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await db.collection("files").insertOne({ ...metadata });
    } catch (dbErr) {
      // Attempt compensating cleanup so Cloudinary does not keep an orphaned asset
      try {
        await deleteFromCloudinary({
          publicId: uploaded.publicId,
          resourceType: uploaded.resourceType,
          deliveryType: uploaded.deliveryType,
        });
      } catch (cleanupErr) {
        console.warn(
          "[STORAGE] Failed to clean up Cloudinary asset after DB insert error:",
          uploaded.publicId,
          cleanupErr?.code || cleanupErr?.message
        );
      }
      throw dbErr;
    }

    return metadata;
  }

  // Legacy MongoDB binary storage (used when provider is "mongodb" or Cloudinary is unconfigured in "auto" mode)
  const inferredVisibility =
    visibility === "private" || safeMime === "application/pdf" || folderKey === "documents"
      ? "private"
      : "public";

  const metadata = {
    id: fileId,
    fileName,
    originalName: sanitizeDownloadName(originalName || fileName),
    mimeType: safeMime,
    size: buffer.length,
    bytes: buffer.length,
    url,
    uploadedBy,
    storageProvider: "mongodb",
    visibility: inferredVisibility,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection("files").insertOne({
    ...metadata,
    data: new Binary(buffer),
  });

  return metadata;
}

export async function persistDataUrlToUpload(
  value,
  originalName,
  uploadedBy = "",
  options = {}
) {
  if (!value || typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed.startsWith("data:")) return trimmed;

  const match = trimmed.match(/^data:([^;,]+)(?:;[^,]+)*;base64,([\s\S]+)$/i);
  if (!match) {
    throw new AppError(400, "INVALID_FILE_TYPE", "Invalid base64 data URL.");
  }

  const mime = normalizeMime(match[1]);
  if (!ALLOWED_MIMES.has(mime)) {
    throw new AppError(
      400,
      "INVALID_FILE_TYPE",
      "Only JPG, JPEG, PNG, WEBP, and PDF files are allowed."
    );
  }

  const base64Body = match[2].replace(/\s+/g, "");
  const buffer = Buffer.from(base64Body, "base64");
  if (!buffer.length) {
    throw new AppError(400, "INVALID_FILE", "Decoded file data is empty.");
  }

  const ext = getExtFromMime(mime);
  const saved = await saveBufferToUploads({
    buffer,
    ext,
    originalName,
    mimeType: mime,
    uploadedBy,
    folderKey: options?.folderKey || "",
    visibility: options?.visibility || "",
  });
  return saved.url;
}

export async function persistImageList(items, uploadedBy = "", options = {}) {
  if (!Array.isArray(items)) return [];
  const results = await Promise.all(
    items.map((item) =>
      typeof item === "string"
        ? persistDataUrlToUpload(item, "", uploadedBy, options)
        : Promise.resolve("")
    )
  );
  return results.filter(Boolean);
}

export async function persistCategoryPhotosMap(categoryPhotos, uploadedBy = "", options = {}) {
  if (!categoryPhotos || typeof categoryPhotos !== "object") return {};
  const next = {};
  for (const [tag, urls] of Object.entries(categoryPhotos)) {
    if (Array.isArray(urls)) {
      next[tag] = await persistImageList(urls, uploadedBy, options);
    }
  }
  return next;
}
