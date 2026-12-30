import dotenv from "dotenv";

dotenv.config();

const isProduction = process.env.NODE_ENV === "production";

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET environment variable must be set in backend/.env.");
}

if (!process.env.JWT_REFRESH_SECRET) {
  throw new Error("JWT_REFRESH_SECRET environment variable must be set in backend/.env.");
}

const frontendOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";
const parsedOrigins = frontendOrigin
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

// BUG-13: Disallow wildcard '*' origin when credentials are enabled in production
if (isProduction && (parsedOrigins.length === 0 || parsedOrigins.includes("*"))) {
  throw new Error(
    "FRONTEND_ORIGIN must contain explicit origin(s) in production and must not include '*'."
  );
}

const defaultAdvancePct = Number(process.env.DEFAULT_ADVANCE_PCT);
const advancePct = Number.isFinite(defaultAdvancePct) && defaultAdvancePct > 0 ? defaultAdvancePct : 40;

// Cloudinary / media storage configuration (Stage 2)
const rawProvider = String(process.env.MEDIA_STORAGE_PROVIDER || "auto").trim().toLowerCase();
const mediaStorageProvider = ["auto", "mongodb", "cloudinary"].includes(rawProvider)
  ? rawProvider
  : "auto";
const cloudinaryCloudName = String(process.env.CLOUDINARY_CLOUD_NAME || "").trim();
const cloudinaryApiKey = String(process.env.CLOUDINARY_API_KEY || "").trim();
const cloudinaryApiSecret = String(process.env.CLOUDINARY_API_SECRET || "").trim();
const isCloudinaryConfigured = Boolean(
  cloudinaryCloudName && cloudinaryApiKey && cloudinaryApiSecret
);

if (mediaStorageProvider === "cloudinary" && !isCloudinaryConfigured) {
  throw new Error(
    "MEDIA_STORAGE_PROVIDER is set to 'cloudinary', so CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET must all be set."
  );
}

const rawFolderPrefix = String(process.env.CLOUDINARY_FOLDER_PREFIX || "decoration")
  .trim()
  .replace(/[^a-zA-Z0-9/_-]/g, "")
  .replace(/^\/+|\/+$/g, "");
const cloudinaryUploadTimeoutMs = Number(process.env.CLOUDINARY_UPLOAD_TIMEOUT_MS);
const cloudinarySignedUrlTtlSeconds = Number(process.env.CLOUDINARY_SIGNED_URL_TTL_SECONDS);

export const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction,
  frontendOrigin,
  allowedOrigins: parsedOrigins.filter((o) => o !== "*"),
  jwtSecret: process.env.JWT_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "2h",
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  maxUploadMb: Math.max(1, Number(process.env.MAX_UPLOAD_MB) || 15),
  mediaStorageProvider,
  isCloudinaryConfigured,
  cloudinary: {
    cloudName: cloudinaryCloudName,
    apiKey: cloudinaryApiKey,
    apiSecret: cloudinaryApiSecret,
    folderPrefix: rawFolderPrefix || "decoration",
    uploadTimeoutMs:
      Number.isFinite(cloudinaryUploadTimeoutMs) && cloudinaryUploadTimeoutMs >= 1000
        ? cloudinaryUploadTimeoutMs
        : 30_000,
    signedUrlTtlSeconds:
      Number.isFinite(cloudinarySignedUrlTtlSeconds) && cloudinarySignedUrlTtlSeconds >= 30
        ? Math.min(cloudinarySignedUrlTtlSeconds, 3600)
        : 300,
  },
  lockDurationMs: Math.max(60_000, Number(process.env.LOCK_DURATION_MS) || 10 * 60 * 1000),
  defaultServiceRadiusKm: Math.max(1, Number(process.env.DEFAULT_SERVICE_RADIUS_KM) || 25),
  defaultMaxEventsPerDay: Math.max(1, Number(process.env.DEFAULT_MAX_EVENTS_PER_DAY) || 2),
  defaultPlatformSettings: {
    id: "commission_config",
    platformCommissionPct: Number(process.env.DEFAULT_COMMISSION_PCT) || 12,
    advancePct,
    balancePct: 100 - advancePct,
    gstPct: Number(process.env.DEFAULT_GST_PCT) || 18,
    settlementDays: Number(process.env.DEFAULT_SETTLEMENT_DAYS) || 2,
  },
};
