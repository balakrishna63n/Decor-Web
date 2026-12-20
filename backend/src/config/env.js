import dotenv from "dotenv";

dotenv.config();

const isProduction = process.env.NODE_ENV === "production";

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET environment variable must be set in backend/.env.");
}

if (!process.env.JWT_REFRESH_SECRET) {
  throw new Error("JWT_REFRESH_SECRET environment variable must be set in backend/.env.");
}

const defaultAdvancePct = Number(process.env.DEFAULT_ADVANCE_PCT);
const advancePct = Number.isFinite(defaultAdvancePct) && defaultAdvancePct > 0 ? defaultAdvancePct : 40;

export const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction,
  frontendOrigin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
  jwtSecret: process.env.JWT_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "2h",
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  maxUploadMb: Math.max(1, Number(process.env.MAX_UPLOAD_MB) || 15),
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
