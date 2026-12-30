import { Router } from "express";
import { getDb } from "../lib/mongodb.js";
import { sendError } from "../lib/errors.js";
import { isEmailTaken, isValidEmail, normalizeEmail } from "../lib/accounts.js";
import { getPermissionsForRole, normalizeAdminRole } from "../lib/rbac.js";
import { clearAuthCookies } from "../lib/jwt.js";
import { persistDataUrlToUpload } from "../lib/uploads.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

async function findUserById(db, userId) {
  const admin = await db.collection("admins").findOne({ id: userId });
  if (admin) return { doc: admin, role: "admin", col: "admins" };

  const decorator = await db.collection("decorators").findOne({ id: userId });
  if (decorator) return { doc: decorator, role: "decorator", col: "decorators" };

  const customer = await db.collection("customers").findOne({ id: userId });
  if (customer) return { doc: customer, role: "customer", col: "customers" };

  return null;
}

function sanitizeUser(doc, role) {
  const { _id, password: _password, ...rest } = doc;
  if (role === "admin") {
    const adminRole = normalizeAdminRole(rest.adminRole);
    return { ...rest, role: "admin", adminRole, permissions: getPermissionsForRole(adminRole) };
  }
  return { ...rest, role };
}

function canAccessUser(reqUser, targetId) {
  return reqUser.id === targetId || reqUser.role === "admin";
}

// GET /api/v1/users/:userId
router.get("/:userId", authenticate, async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!canAccessUser(req.user, userId)) {
      return sendError(res, 403, "FORBIDDEN", "You can only view your own profile.");
    }

    const db = await getDb();
    const found = await findUserById(db, userId);
    if (!found) {
      return sendError(res, 404, "NOT_FOUND", "User account not found.");
    }

    return res.json({ ok: true, user: sanitizeUser(found.doc, found.role) });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/v1/users/:userId
router.put("/:userId", authenticate, async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!canAccessUser(req.user, userId)) {
      return sendError(res, 403, "FORBIDDEN", "You can only update your own profile.");
    }

    const db = await getDb();
    const found = await findUserById(db, userId);
    if (!found) {
      return sendError(res, 404, "NOT_FOUND", "User account not found.");
    }

    const { doc, role, col } = found;
    const body = req.body || {};
    const updates = {};

    if (typeof body.email === "string" && body.email.trim()) {
      const nextEmail = normalizeEmail(body.email);
      if (!isValidEmail(nextEmail)) {
        return sendError(res, 400, "VALIDATION_ERROR", "Please enter a valid email address.");
      }
      if (nextEmail !== normalizeEmail(doc.email || "")) {
        const taken = await isEmailTaken(db, nextEmail, userId);
        if (taken) {
          return sendError(
            res,
            409,
            "EMAIL_EXISTS",
            "Another account is already using this email address."
          );
        }
      }
      updates.email = nextEmail;
    }

    if (typeof body.name === "string" && body.name.trim()) {
      updates[role === "decorator" ? "studioName" : "name"] = body.name.trim();
    }

    if (role === "customer") {
      if (typeof body.phone === "string") updates.phone = body.phone.trim();
      if (typeof body.gender === "string") updates.gender = body.gender.trim();
      if (typeof body.dateOfBirth === "string") updates.dateOfBirth = body.dateOfBirth.trim();
      if (typeof body.city === "string") updates.city = body.city.trim();
      if (typeof body.profileImage === "string") {
        updates.profileImage = body.profileImage.startsWith("data:")
          ? await persistDataUrlToUpload(body.profileImage, "", userId)
          : body.profileImage.trim();
      }
      if (Array.isArray(body.addresses)) updates.addresses = body.addresses;
      if (body.notificationPreferences && typeof body.notificationPreferences === "object") {
        updates.notificationPreferences = body.notificationPreferences;
      }
      if (Array.isArray(body.savedDecoratorIds)) {
        updates.savedDecoratorIds = body.savedDecoratorIds.filter((d) => typeof d === "string");
      }
    }

    if (role === "decorator") {
      const allowed = [
        "studioName",
        "ownerName",
        "phone",
        "city",
        "businessDetails",
        "profileImage",
        "serviceRadiusKm",
      ];
      for (const key of allowed) {
        if (body[key] !== undefined) {
          if (key === "profileImage" && typeof body[key] === "string") {
            updates[key] = await persistDataUrlToUpload(body[key], "", userId);
          } else {
            updates[key] = typeof body[key] === "string" ? body[key].trim() : body[key];
          }
        }
      }
    }

    if (Object.keys(updates).length > 0) {
      updates.updatedAt = new Date().toISOString();
      await db.collection(col).updateOne({ id: userId }, { $set: updates });
    }

    const updated = await db
      .collection(col)
      .findOne({ id: userId }, { projection: { _id: 0, password: 0 } });

    return res.json({ ok: true, updates, user: sanitizeUser(updated, role) });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/v1/users/:userId
router.delete("/:userId", authenticate, async (req, res, next) => {
  try {
    const { userId } = req.params;
    const isSelf = req.user.id === userId;
    const isSuperAdmin = req.user.role === "admin" && req.user.adminRole === "super_admin";

    if (!isSelf && !isSuperAdmin) {
      return sendError(
        res,
        403,
        "FORBIDDEN",
        "Only the account owner or Super Admin can delete this account."
      );
    }

    const db = await getDb();
    const found = await findUserById(db, userId);
    if (!found) {
      return sendError(res, 404, "NOT_FOUND", "User account not found.");
    }

    await db.collection(found.col).deleteOne({ id: userId });
    if (isSelf) {
      clearAuthCookies(res);
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
