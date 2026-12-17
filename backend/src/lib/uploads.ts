import { access, mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";

export const UPLOAD_DIR = path.join(process.cwd(), "uploads");

function getExtFromMime(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes("png")) return "png";
  if (m.includes("webp")) return "webp";
  if (m.includes("gif")) return "gif";
  if (m.includes("svg")) return "svg";
  if (m.includes("pdf")) return "pdf";
  return "jpg";
}

function sanitizeBaseName(originalName?: string): string {
  if (!originalName) return "";
  const withoutExt = originalName.replace(/\.[^/.]+$/, "");
  return withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function saveBufferToUploads(
  buffer: Buffer,
  ext: string,
  originalName?: string
): Promise<string> {
  await mkdir(UPLOAD_DIR, { recursive: true });
  const cleanExt = ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
  const base = sanitizeBaseName(originalName) || Date.now().toString(36);

  let fileName = `${base}.${cleanExt}`;
  if (await fileExists(path.join(UPLOAD_DIR, fileName))) {
    const suffix = crypto.randomBytes(2).toString("hex");
    fileName = `${base}-${suffix}.${cleanExt}`;
  }

  await writeFile(path.join(UPLOAD_DIR, fileName), buffer);
  return `/api/uploads/${fileName}`;
}

export async function persistDataUrlToUpload(
  value?: string,
  originalName?: string
): Promise<string> {
  if (!value || typeof value !== "string") return "";
  if (!value.startsWith("data:")) return value;

  const match = value.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return value;

  const mime = match[1];
  const base64Body = match[2];
  const buffer = Buffer.from(base64Body, "base64");
  const ext = getExtFromMime(mime);
  return saveBufferToUploads(buffer, ext, originalName);
}
