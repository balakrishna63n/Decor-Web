import { getDb } from "../lib/mongodb.js";
import { sendError } from "../lib/errors.js";
import { extractAccessToken, verifyAccessToken } from "../lib/jwt.js";
import { getPermissionsForRole, normalizeAdminRole } from "../lib/rbac.js";

export async function resolveUserFromRequest(req) {
  const token = extractAccessToken(req);
  if (!token) return null;

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    return null;
  }

  if (!decoded?.id || !decoded?.role) return null;

  const db = await getDb();

  if (decoded.role === "admin") {
    const admin = await db
      .collection("admins")
      .findOne({ id: decoded.id }, { projection: { _id: 0, password: 0 } });
    if (!admin || admin.active === false) return null;
    if ((decoded.tokenVersion ?? 0) !== (admin.tokenVersion ?? 0)) return null;
    const adminRole = normalizeAdminRole(admin.adminRole);
    return {
      id: String(admin.id),
      role: "admin",
      adminRole,
      permissions: getPermissionsForRole(adminRole),
      name: String(admin.name || "Admin"),
      email: String(admin.email || ""),
    };
  }

  if (decoded.role === "decorator") {
    const dec = await db
      .collection("decorators")
      .findOne({ id: decoded.id }, { projection: { _id: 0, password: 0 } });
    if (!dec || dec.active === false || dec.status === "Rejected") return null;
    if ((decoded.tokenVersion ?? 0) !== (dec.tokenVersion ?? 0)) return null;
    return {
      id: String(dec.id),
      role: "decorator",
      status: String(dec.status || "Pending"),
      name: String(dec.studioName || dec.ownerName || "Decorator"),
      email: String(dec.email || ""),
    };
  }

  if (decoded.role === "customer") {
    const cust = await db
      .collection("customers")
      .findOne({ id: decoded.id }, { projection: { _id: 0, password: 0 } });
    if (!cust || cust.active === false) return null;
    if ((decoded.tokenVersion ?? 0) !== (cust.tokenVersion ?? 0)) return null;
    return {
      id: String(cust.id),
      role: "customer",
      name: String(cust.name || "Customer"),
      email: String(cust.email || ""),
    };
  }

  return null;
}

export async function authenticate(req, res, next) {
  try {
    const user = await resolveUserFromRequest(req);
    if (!user) {
      return sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
    }
    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    req.user = await resolveUserFromRequest(req);
    return next();
  } catch {
    req.user = null;
    return next();
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
    }
    if (!roles.includes(req.user.role)) {
      return sendError(res, 403, "FORBIDDEN", "You do not have permission to perform this action.");
    }
    return next();
  };
}

export function requireAdminPermission(permission) {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 401, "UNAUTHORIZED", "Admin authentication required.");
    }
    if (req.user.role !== "admin") {
      return sendError(res, 403, "FORBIDDEN", "Admin access required.");
    }
    const perms = Array.isArray(req.user.permissions) ? req.user.permissions : [];
    if (!perms.includes(permission)) {
      const label = req.user.adminRole === "operations_admin" ? "Operations Admin" : "Your role";
      return sendError(
        res,
        403,
        "FORBIDDEN",
        `${label} does not have '${permission}' permission. Super Admin access required.`
      );
    }
    return next();
  };
}
