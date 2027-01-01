import { v2 as cloudinarySdk } from "cloudinary";
import { config } from "../config/env.js";
import { AppError } from "./errors.js";

// Centralized Cloudinary storage adapter (Stages 2–3).
// Never logs secrets or raw file bytes. Preserves legacy MongoDB storage fallback.

let configuredKey = "";
let testClientOverride = null;

export function setCloudinaryClientForTesting(mockClient) {
  testClientOverride = mockClient || null;
}

export function isCloudinaryConfigured() {
  return Boolean(
    config.cloudinary?.cloudName &&
      config.cloudinary?.apiKey &&
      config.cloudinary?.apiSecret
  );
}

export function getActiveStorageProvider() {
  const mode = config.mediaStorageProvider || "auto";
  if (mode === "mongodb") return "mongodb";
  if (mode === "cloudinary") {
    if (!isCloudinaryConfigured()) {
      throw new AppError(
        503,
        "STORAGE_NOT_CONFIGURED",
        "Cloudinary storage is enabled but credentials are missing."
      );
    }
    return "cloudinary";
  }
  // auto: use Cloudinary only when all 3 server env credentials are configured
  return isCloudinaryConfigured() ? "cloudinary" : "mongodb";
}

function getClient() {
  if (testClientOverride) return testClientOverride;
  if (!isCloudinaryConfigured()) {
    throw new AppError(
      503,
      "STORAGE_NOT_CONFIGURED",
      "Cloudinary credentials are not configured on this server."
    );
  }
  const nextKey = `${config.cloudinary.cloudName}:${config.cloudinary.apiKey}`;
  if (configuredKey !== nextKey) {
    cloudinarySdk.config({
      cloud_name: config.cloudinary.cloudName,
      api_key: config.cloudinary.apiKey,
      api_secret: config.cloudinary.apiSecret,
      secure: true,
    });
    configuredKey = nextKey;
  }
  return cloudinarySdk;
}

export function resolveSafeFolder(folderKey = "", mimeType = "") {
  const isPdf = String(mimeType || "").trim().toLowerCase() === "application/pdf";
  const prefix = String(config.cloudinary?.folderPrefix || "decoration")
    .trim()
    .replace(/[^a-zA-Z0-9/_-]/g, "")
    .replace(/^\/+|\/+$/g, "") || "decoration";
  // Keep raw private PDFs isolated under <prefix>/documents; route all NEW image uploads directly into <prefix>
  if (isPdf) {
    return `${prefix}/documents`;
  }
  return prefix;
}

export function resolveResourcePolicy({ folderKey = "", mimeType = "", visibility = "" } = {}) {
  const normalizedKey = String(folderKey || "").trim();
  const isPdf = String(mimeType || "").toLowerCase() === "application/pdf";
  const folder = resolveSafeFolder(normalizedKey, mimeType);
  const isPrivate =
    visibility === "private" || isPdf || normalizedKey === "documents";

  return {
    folder,
    resourceType: isPdf ? "raw" : "image",
    deliveryType: isPrivate ? "authenticated" : "upload",
    visibility: isPrivate ? "private" : "public",
  };
}

function sanitizePublicIdSegment(value = "") {
  return String(value || "")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 80);
}

function mapCloudinaryError(err, action = "operation") {
  if (err instanceof AppError) return err;
  const httpCode = Number(err?.http_code || err?.statusCode || 0);
  const message = String(err?.message || "");
  if (err?.code === "ETIMEDOUT" || /timeout/i.test(message)) {
    return new AppError(504, "STORAGE_TIMEOUT", `Media storage ${action} timed out.`);
  }
  if (httpCode === 401 || httpCode === 403) {
    return new AppError(502, "STORAGE_AUTH_FAILED", "Media storage authentication failed.");
  }
  if (httpCode === 400) {
    return new AppError(400, "STORAGE_INVALID_ASSET", "Media storage rejected the asset.");
  }
  return new AppError(502, "STORAGE_PROVIDER_ERROR", `Media storage ${action} failed.`);
}

// Safe read-only connectivity check (uploads/deletes NO assets, exposes NO secrets)
export async function checkCloudinaryHealth() {
  if (!isCloudinaryConfigured()) {
    return {
      configured: false,
      activeProvider: getActiveStorageProvider(),
      ok: false,
      reason: "Cloudinary credentials are not configured.",
    };
  }
  try {
    const client = getClient();
    const res = await client.api.ping();
    return {
      configured: true,
      activeProvider: getActiveStorageProvider(),
      ok: res?.status === "ok",
    };
  } catch (err) {
    return {
      configured: true,
      activeProvider: getActiveStorageProvider(),
      ok: false,
      reason: mapCloudinaryError(err, "health check").message,
    };
  }
}

export async function uploadBufferToCloudinary({
  buffer,
  fileId,
  mimeType,
  folderKey = "",
  visibility = "",
  timeoutMs,
}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError(400, "INVALID_FILE", "Empty file cannot be uploaded.");
  }

  const safeId = sanitizePublicIdSegment(fileId);
  if (!safeId) {
    throw new AppError(400, "VALIDATION_ERROR", "A valid server-generated fileId is required.");
  }

  const policy = resolveResourcePolicy({ folderKey, mimeType, visibility });
  const publicId = `${policy.folder}/${safeId}`;
  const effectiveTimeout = Number(timeoutMs) || config.cloudinary.uploadTimeoutMs || 30_000;
  const client = getClient();

  const uploadOptions = {
    public_id: publicId,
    // Ensures placement inside the folder in Cloudinary Dynamic Folders accounts
    // without double-prefixing public_id on Classic Fixed Folders accounts.
    asset_folder: policy.folder,
    resource_type: policy.resourceType,
    type: policy.deliveryType,
    overwrite: false,
    unique_filename: false,
    use_filename: false,
    timeout: effectiveTimeout,
  };

  let result;
  try {
    result = await new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          const timeoutErr = new Error("Cloudinary upload timed out");
          timeoutErr.code = "ETIMEDOUT";
          reject(timeoutErr);
        }
      }, effectiveTimeout);

      const stream = client.uploader.upload_stream(uploadOptions, (err, uploaded) => {
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        if (err) return reject(err);
        return resolve(uploaded);
      });

      stream.on("error", (streamErr) => {
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        reject(streamErr);
      });

      stream.end(buffer);
    });
  } catch (err) {
    // Retry-safe idempotency: if a prior ambiguous attempt already saved the deterministic publicId,
    // verify the existing asset instead of creating a duplicate.
    if (Number(err?.http_code) === 409 || /already exists/i.test(String(err?.message || ""))) {
      const existing = await getCloudinaryAssetMetadata({
        publicId,
        resourceType: policy.resourceType,
        deliveryType: policy.deliveryType,
      });
      if (existing) return existing;
    }
    throw mapCloudinaryError(err, "upload");
  }

  if (!result?.public_id || !result?.secure_url) {
    throw new AppError(502, "STORAGE_PROVIDER_ERROR", "Media storage returned incomplete metadata.");
  }

  return {
    storageProvider: "cloudinary",
    publicId: result.public_id,
    secureUrl: result.secure_url,
    resourceType: result.resource_type || policy.resourceType,
    deliveryType: result.type || policy.deliveryType,
    format: result.format || "",
    bytes: Number(result.bytes) || buffer.length,
    width: typeof result.width === "number" ? result.width : null,
    height: typeof result.height === "number" ? result.height : null,
    folder: policy.folder,
    visibility: policy.visibility,
  };
}

export async function getCloudinaryAssetMetadata({
  publicId,
  resourceType = "image",
  deliveryType = "upload",
}) {
  if (!publicId) return null;
  const client = getClient();
  try {
    const result = await client.api.resource(publicId, {
      resource_type: resourceType,
      type: deliveryType,
    });
    if (!result?.public_id) return null;
    return {
      storageProvider: "cloudinary",
      publicId: result.public_id,
      secureUrl: result.secure_url || "",
      resourceType: result.resource_type || resourceType,
      deliveryType: result.type || deliveryType,
      format: result.format || "",
      bytes: Number(result.bytes) || 0,
      width: typeof result.width === "number" ? result.width : null,
      height: typeof result.height === "number" ? result.height : null,
      folder: publicId.includes("/") ? publicId.split("/").slice(0, -1).join("/") : "",
      visibility: deliveryType === "authenticated" ? "private" : "public",
    };
  } catch (err) {
    if (Number(err?.http_code) === 404) return null;
    throw mapCloudinaryError(err, "metadata lookup");
  }
}

export async function deleteFromCloudinary({
  publicId,
  resourceType = "image",
  deliveryType = "upload",
}) {
  if (!publicId) return { deleted: false, notFound: true };
  const client = getClient();
  try {
    const result = await client.uploader.destroy(publicId, {
      resource_type: resourceType,
      type: deliveryType,
      invalidate: true,
    });
    if (result?.result === "not found") {
      return { deleted: false, notFound: true };
    }
    return { deleted: result?.result === "ok", result: result?.result || "unknown" };
  } catch (err) {
    throw mapCloudinaryError(err, "delete");
  }
}

export function getSignedPrivateUrl({
  publicId,
  resourceType = "raw",
  deliveryType = "authenticated",
  format = "",
  expiresInSeconds,
}) {
  if (!publicId) {
    throw new AppError(400, "VALIDATION_ERROR", "publicId is required to sign delivery URL.");
  }
  const client = getClient();
  const ttl = Number(expiresInSeconds) || config.cloudinary.signedUrlTtlSeconds || 300;
  const expiresAt = Math.floor(Date.now() / 1000) + ttl;
  return client.url(publicId, {
    resource_type: resourceType,
    type: deliveryType,
    secure: true,
    sign_url: true,
    expires_at: expiresAt,
    ...(format ? { format } : {}),
  });
}
