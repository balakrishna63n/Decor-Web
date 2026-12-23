import crypto from "crypto";
import { Binary } from "mongodb";
import { getDb } from "./mongodb.js";

export const MIME_MAP = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  pdf: "application/pdf",
};

function getExtFromMime(mime = "") {
  const m = mime.toLowerCase();
  if (m.includes("png")) return "png";
  if (m.includes("webp")) return "webp";
  if (m.includes("gif")) return "gif";
  if (m.includes("svg")) return "svg";
  if (m.includes("pdf")) return "pdf";
  return "jpg";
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

export async function saveBufferToUploads({
  buffer,
  ext,
  originalName,
  mimeType,
  uploadedBy = "",
}) {
  const cleanExt = String(ext || "").replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
  const base = sanitizeBaseName(originalName) || Date.now().toString(36);
  const fileId = `file-${crypto.randomBytes(8).toString("hex")}`;
  const fileName = `${base}-${fileId.slice(-6)}.${cleanExt}`;

  const resolvedMime = mimeType || MIME_MAP[cleanExt] || "application/octet-stream";
  const url = `/api/v1/files/${fileId}`;

  const metadata = {
    id: fileId,
    fileName,
    originalName: originalName || fileName,
    mimeType: resolvedMime,
    size: buffer.length,
    url,
    uploadedBy,
    createdAt: new Date().toISOString(),
  };

  const db = await getDb();
  await db.collection("files").insertOne({
    ...metadata,
    data: new Binary(buffer),
  });

  return metadata;
}

export async function persistDataUrlToUpload(value, originalName, uploadedBy = "") {
  if (!value || typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed.startsWith("data:")) return trimmed;

  const match = trimmed.match(/^data:([^;,]+)(?:;[^,]+)*;base64,([\s\S]+)$/i);
  if (!match) return trimmed;

  const mime = match[1].trim();
  const base64Body = match[2].replace(/\s+/g, "");
  const buffer = Buffer.from(base64Body, "base64");
  if (!buffer.length) return "";

  const ext = getExtFromMime(mime);
  const saved = await saveBufferToUploads({
    buffer,
    ext,
    originalName,
    mimeType: mime,
    uploadedBy,
  });
  return saved.url;
}

export async function persistImageList(items, uploadedBy = "") {
  if (!Array.isArray(items)) return [];
  const results = await Promise.all(
    items.map((item) =>
      typeof item === "string" ? persistDataUrlToUpload(item, "", uploadedBy) : Promise.resolve("")
    )
  );
  return results.filter(Boolean);
}

export async function persistCategoryPhotosMap(categoryPhotos, uploadedBy = "") {
  if (!categoryPhotos || typeof categoryPhotos !== "object") return {};
  const next = {};
  for (const [tag, urls] of Object.entries(categoryPhotos)) {
    if (Array.isArray(urls)) {
      next[tag] = await persistImageList(urls, uploadedBy);
    }
  }
  return next;
}
