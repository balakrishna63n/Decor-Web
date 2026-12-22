import { access, mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { Binary } from "mongodb";
import { getDb } from "./mongodb.js";

export const UPLOAD_DIR = path.join(process.cwd(), "uploads");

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

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function saveBufferToUploads({
  buffer,
  ext,
  originalName,
  mimeType,
  uploadedBy = "",
}) {
  await mkdir(UPLOAD_DIR, { recursive: true });
  const cleanExt = String(ext || "").replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
  const base = sanitizeBaseName(originalName) || Date.now().toString(36);
  const fileId = `file-${crypto.randomBytes(8).toString("hex")}`;

  let fileName = `${base}-${fileId.slice(-6)}.${cleanExt}`;
  if (await fileExists(path.join(UPLOAD_DIR, fileName))) {
    const suffix = crypto.randomBytes(3).toString("hex");
    fileName = `${base}-${suffix}.${cleanExt}`;
  }

  try {
    await writeFile(path.join(UPLOAD_DIR, fileName), buffer);
  } catch (err) {
    console.warn("[UPLOAD] Disk write skipped:", err?.message || err);
  }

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

  try {
    const db = await getDb();
    await db.collection("files").insertOne({
      ...metadata,
      data: new Binary(buffer),
    });
  } catch (err) {
    console.warn("[UPLOAD] Failed to persist file in MongoDB:", err?.message || err);
  }

  return metadata;
}

export async function persistDataUrlToUpload(value, originalName, uploadedBy = "") {
  if (!value || typeof value !== "string") return "";
  if (!value.startsWith("data:")) return value;

  const match = value.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return value;

  const mime = match[1];
  const base64Body = match[2];
  const buffer = Buffer.from(base64Body, "base64");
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

export async function deleteUploadedFile(fileName) {
  if (!fileName) return;
  const safeName = path.basename(fileName);
  const target = path.join(UPLOAD_DIR, safeName);
  try {
    await unlink(target);
  } catch (err) {
    if (err?.code !== "ENOENT") throw err;
  }
}
