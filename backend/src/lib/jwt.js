import jwt from "jsonwebtoken";
import { config } from "../config/env.js";

export const ACCESS_COOKIE_NAME = "decor_access_token";
export const REFRESH_COOKIE_NAME = "decor_refresh_token";

const DEFAULT_ACCESS_MAX_AGE_MS = 2 * 60 * 60 * 1000;
const DEFAULT_REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const DURATION_UNITS_MS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

// BUG-18: Parse JWT expiry config (s/m/h/d or numeric seconds) into cookie maxAge ms
export function parseDurationToMs(value, fallbackMs) {
  if (typeof value === "number") {
    const ms = Math.round(value * 1000);
    return Number.isFinite(ms) && ms > 0 && ms <= Number.MAX_SAFE_INTEGER ? ms : fallbackMs;
  }
  if (typeof value !== "string") {
    return fallbackMs;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return fallbackMs;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    const ms = Math.round(seconds * 1000);
    return Number.isFinite(ms) && ms > 0 && ms <= Number.MAX_SAFE_INTEGER ? ms : fallbackMs;
  }
  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s*([smhd])$/i);
  if (!match) {
    return fallbackMs;
  }
  const amount = Number(match[1]);
  const unitMs = DURATION_UNITS_MS[match[2].toLowerCase()];
  if (!Number.isFinite(amount) || amount <= 0 || !unitMs) {
    return fallbackMs;
  }
  const ms = Math.round(amount * unitMs);
  return Number.isFinite(ms) && ms > 0 && ms <= Number.MAX_SAFE_INTEGER ? ms : fallbackMs;
}

export function signAccessToken(payload) {
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

export function signRefreshToken(payload) {
  return jwt.sign(payload, config.jwtRefreshSecret, {
    expiresIn: config.jwtRefreshExpiresIn,
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, config.jwtSecret);
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, config.jwtRefreshSecret);
}

export function getCookieOptions(maxAgeMs) {
  return {
    httpOnly: true,
    sameSite: config.isProduction ? "none" : "lax",
    secure: config.isProduction,
    path: "/",
    ...(typeof maxAgeMs === "number" ? { maxAge: maxAgeMs } : {}),
  };
}

export function setAuthCookies(res, accessToken, refreshToken) {
  const accessMaxAgeMs = parseDurationToMs(config.jwtExpiresIn, DEFAULT_ACCESS_MAX_AGE_MS);
  const refreshMaxAgeMs = parseDurationToMs(config.jwtRefreshExpiresIn, DEFAULT_REFRESH_MAX_AGE_MS);
  res.cookie(ACCESS_COOKIE_NAME, accessToken, getCookieOptions(accessMaxAgeMs));
  if (refreshToken) {
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getCookieOptions(refreshMaxAgeMs));
  }
}

export function clearAuthCookies(res) {
  const opts = {
    path: "/",
    sameSite: config.isProduction ? "none" : "lax",
    secure: config.isProduction,
  };
  res.clearCookie(ACCESS_COOKIE_NAME, opts);
  res.clearCookie(REFRESH_COOKIE_NAME, opts);
}

export function extractAccessToken(req) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieToken = req.cookies?.[ACCESS_COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken.trim()) {
    return cookieToken.trim();
  }
  return null;
}

export function extractRefreshToken(req) {
  const bodyToken = req.body?.refreshToken;
  if (typeof bodyToken === "string" && bodyToken.trim()) {
    return bodyToken.trim();
  }
  const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken.trim()) {
    return cookieToken.trim();
  }
  return null;
}
