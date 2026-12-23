import { Router } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { getDb } from "../lib/mongodb.js";
import { escapeRegex, sendError } from "../lib/errors.js";
import {
  clearAuthCookies,
  extractRefreshToken,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../lib/jwt.js";
import { getPermissionsForRole, normalizeAdminRole } from "../lib/rbac.js";
import { persistDataUrlToUpload } from "../lib/uploads.js";
import { authenticate, optionalAuth } from "../middleware/auth.js";

const router = Router();

function buildSafeUser(doc, role) {
  const { _id, password: _password, ...rest } = doc;
  if (role === "admin") {
    const adminRole = normalizeAdminRole(rest.adminRole);
    return {
      ...rest,
      role: "admin",
      adminRole,
      permissions: getPermissionsForRole(adminRole),
    };
  }
  return {
    ...rest,
    role,
    name: role === "decorator" ? rest.studioName || rest.ownerName || rest.name : rest.name,
  };
}

function issueSession(res, userDoc, role) {
  const safeUser = buildSafeUser(userDoc, role);
  const tokenPayload = {
    id: safeUser.id,
    role,
    email: safeUser.email,
    ...(role === "admin" ? { adminRole: safeUser.adminRole } : {}),
  };
  const accessToken = signAccessToken(tokenPayload);
  const refreshToken = signRefreshToken({ id: safeUser.id, role });
  setAuthCookies(res, accessToken, refreshToken);
  return {
    session: {
      role,
      id: safeUser.id,
      name: safeUser.name,
      email: safeUser.email,
      ...(role === "admin"
        ? {
            adminRole: safeUser.adminRole,
            permissions: safeUser.permissions,
          }
        : {}),
      ...(role === "decorator" ? { status: safeUser.status || "Pending" } : {}),
    },
    user: safeUser,
    accessToken,
  };
}

function getCollectionForRole(role) {
  if (role === "admin") return "admins";
  if (role === "decorator") return "decorators";
  return "customers";
}

// GET /api/v1/auth/session — Restore authenticated session from cookie or Bearer token
router.get("/session", optionalAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      return res.json({ ok: true, session: null, user: null });
    }
    const db = await getDb();
    const col = getCollectionForRole(req.user.role);
    const doc = await db.collection(col).findOne({ id: req.user.id });
    if (!doc || doc.active === false) {
      return res.json({ ok: true, session: null, user: null });
    }
    const safeUser = buildSafeUser(doc, req.user.role);
    return res.json({
      ok: true,
      session: {
        role: req.user.role,
        id: safeUser.id,
        name: safeUser.name,
        email: safeUser.email,
        ...(req.user.role === "admin"
          ? { adminRole: safeUser.adminRole, permissions: safeUser.permissions }
          : {}),
        ...(req.user.role === "decorator" ? { status: safeUser.status || "Pending" } : {}),
      },
      user: safeUser,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/auth/login — Unified role-based login (Customer or Decorator)
router.post("/login", async (req, res, next) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !password) {
      return sendError(res, 400, "VALIDATION_ERROR", "Email and password are required.");
    }

    const db = await getDb();
    const emailRx = new RegExp(`^${escapeRegex(email)}$`, "i");
    const [customer, decorator] = await Promise.all([
      db.collection("customers").findOne({ email: emailRx }),
      db.collection("decorators").findOne({ email: emailRx }),
    ]);

    if (customer && typeof customer.password === "string") {
      const validCust = await bcrypt.compare(password, customer.password);
      if (validCust) {
        if (customer.active === false) {
          return sendError(
            res,
            403,
            "ACCOUNT_INACTIVE",
            "Your account is inactive. Please contact Admin to activate your account."
          );
        }
        const payload = issueSession(res, customer, "customer");
        return res.json({ ok: true, ...payload });
      }
    }

    if (decorator && typeof decorator.password === "string") {
      const validDec = await bcrypt.compare(password, decorator.password);
      if (validDec) {
        if (decorator.status === "Rejected") {
          return sendError(
            res,
            403,
            "ACCOUNT_REJECTED",
            "Your decorator application was rejected by Admin."
          );
        }
        if (decorator.active === false) {
          return sendError(
            res,
            403,
            "ACCOUNT_INACTIVE",
            "Your decorator account is inactive. Please contact Admin to activate your account."
          );
        }
        const payload = issueSession(res, decorator, "decorator");
        return res.json({ ok: true, ...payload });
      }
    }

    return sendError(res, 401, "INVALID_CREDENTIALS", "Invalid email or password.");
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/auth/login/customer — Customer collection ONLY
router.post("/login/customer", async (req, res, next) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !password) {
      return sendError(res, 400, "VALIDATION_ERROR", "Email and password are required.");
    }

    const db = await getDb();
    const emailRx = new RegExp(`^${escapeRegex(email)}$`, "i");
    const customer = await db.collection("customers").findOne({ email: emailRx });

    if (!customer || !customer.password || typeof customer.password !== "string") {
      return sendError(res, 401, "INVALID_CREDENTIALS", "Invalid customer email or password.");
    }

    const valid = await bcrypt.compare(password, customer.password);
    if (!valid) {
      return sendError(res, 401, "INVALID_CREDENTIALS", "Invalid customer email or password.");
    }

    if (customer.active === false) {
      return sendError(
        res,
        403,
        "ACCOUNT_INACTIVE",
        "Your account is inactive. Please contact Admin to activate your account."
      );
    }

    const payload = issueSession(res, customer, "customer");
    return res.json({ ok: true, ...payload });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/auth/login/decorator — Decorator collection ONLY
router.post("/login/decorator", async (req, res, next) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !password) {
      return sendError(res, 400, "VALIDATION_ERROR", "Email and password are required.");
    }

    const db = await getDb();
    const emailRx = new RegExp(`^${escapeRegex(email)}$`, "i");
    const decorator = await db.collection("decorators").findOne({ email: emailRx });

    if (!decorator || !decorator.password || typeof decorator.password !== "string") {
      return sendError(res, 401, "INVALID_CREDENTIALS", "Invalid decorator email or password.");
    }

    const valid = await bcrypt.compare(password, decorator.password);
    if (!valid) {
      return sendError(res, 401, "INVALID_CREDENTIALS", "Invalid decorator email or password.");
    }

    if (decorator.status === "Rejected") {
      return sendError(
        res,
        403,
        "ACCOUNT_REJECTED",
        "Your decorator application was rejected by Admin."
      );
    }

    if (decorator.active === false) {
      return sendError(
        res,
        403,
        "ACCOUNT_INACTIVE",
        "Your decorator account is inactive. Please contact Admin to activate your account."
      );
    }

    const payload = issueSession(res, decorator, "decorator");
    return res.json({ ok: true, ...payload });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/auth/login/admin — Admin collection ONLY
router.post("/login/admin", async (req, res, next) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !password) {
      return sendError(res, 400, "VALIDATION_ERROR", "Email and password are required.");
    }

    const db = await getDb();
    const emailRx = new RegExp(`^${escapeRegex(email)}$`, "i");
    const admin = await db.collection("admins").findOne({ email: emailRx });

    if (!admin || !admin.password || typeof admin.password !== "string") {
      return sendError(res, 401, "INVALID_CREDENTIALS", "Invalid admin email or password.");
    }

    const valid = await bcrypt.compare(password, admin.password);
    if (!valid) {
      return sendError(res, 401, "INVALID_CREDENTIALS", "Invalid admin email or password.");
    }

    const payload = issueSession(res, admin, "admin");
    return res.json({ ok: true, ...payload });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/auth/register/customer
router.post("/register/customer", async (req, res, next) => {
  try {
    const profile = req.body?.profile || req.body || {};
    const email = typeof profile.email === "string" ? profile.email.trim().toLowerCase() : "";
    const password = typeof profile.password === "string" ? profile.password : "";
    const name = typeof profile.name === "string" ? profile.name.trim() : "";

    if (!name || !email || !password) {
      return sendError(res, 400, "VALIDATION_ERROR", "Name, email, and password are required.");
    }
    if (password.length < 6) {
      return sendError(res, 400, "VALIDATION_ERROR", "Password must be at least 6 characters long.");
    }

    const db = await getDb();
    const emailRx = new RegExp(`^${escapeRegex(email)}$`, "i");
    const [existingCust, existingDec, existingAdmin] = await Promise.all([
      db.collection("customers").findOne({ email: emailRx }),
      db.collection("decorators").findOne({ email: emailRx }),
      db.collection("admins").findOne({ email: emailRx }),
    ]);

    if (existingCust || existingDec || existingAdmin) {
      return sendError(
        res,
        409,
        "EMAIL_EXISTS",
        "An account with this email is already registered."
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const id = `cust-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
    const doc = {
      id,
      name,
      email,
      password: passwordHash,
      phone: typeof profile.phone === "string" ? profile.phone.trim() : "",
      city: typeof profile.city === "string" ? profile.city.trim() : "",
      gender: typeof profile.gender === "string" ? profile.gender.trim() : "",
      dateOfBirth: typeof profile.dateOfBirth === "string" ? profile.dateOfBirth.trim() : "",
      profileImage: await persistDataUrlToUpload(profile.profileImage || "", "", id),
      addresses: Array.isArray(profile.addresses) ? profile.addresses : [],
      savedDecoratorIds: [],
      notificationPreferences: {
        bookingUpdates: true,
        quotesAndBids: true,
        promotions: false,
      },
      registeredAt: new Date().toISOString(),
    };

    await db.collection("customers").insertOne({ ...doc });
    const payload = issueSession(res, doc, "customer");
    return res.status(201).json({ ok: true, id, ...payload });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/auth/register/decorator
router.post("/register/decorator", async (req, res, next) => {
  try {
    const profile = req.body?.profile || req.body || {};
    const email = typeof profile.email === "string" ? profile.email.trim().toLowerCase() : "";
    const password = typeof profile.password === "string" ? profile.password : "";
    const fullName =
      typeof profile.fullName === "string"
        ? profile.fullName.trim()
        : typeof profile.ownerName === "string"
        ? profile.ownerName.trim()
        : "";
    const studioName =
      typeof profile.studioName === "string" && profile.studioName.trim()
        ? profile.studioName.trim()
        : fullName;

    if (!studioName || !email) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Full name (or studio name) and email are required."
      );
    }
    if (password && password.length < 6) {
      return sendError(res, 400, "VALIDATION_ERROR", "Password must be at least 6 characters long.");
    }

    const db = await getDb();
    const emailRx = new RegExp(`^${escapeRegex(email)}$`, "i");
    const [existingCust, existingDec, existingAdmin] = await Promise.all([
      db.collection("customers").findOne({ email: emailRx }),
      db.collection("decorators").findOne({ email: emailRx }),
      db.collection("admins").findOne({ email: emailRx }),
    ]);

    if (existingCust || existingDec || existingAdmin) {
      return sendError(
        res,
        409,
        "EMAIL_EXISTS",
        "An account with this email is already registered."
      );
    }

    const id = `dec-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
    const normalizedCategoryPhotos = {};
    if (profile.categoryPhotos && typeof profile.categoryPhotos === "object") {
      for (const [tag, urls] of Object.entries(profile.categoryPhotos)) {
        if (Array.isArray(urls) && urls.length > 0) {
          normalizedCategoryPhotos[tag] = (
            await Promise.all(
              urls.map((u) => persistDataUrlToUpload(typeof u === "string" ? u : "", "", id))
            )
          ).filter(Boolean);
        }
      }
    }

    const hasCategoryPhotos = Object.values(normalizedCategoryPhotos).some((arr) => arr.length > 0);
    const {
      gstCertFile: _gstFile,
      panCardFile: _panFile,
      aadhaarCardFile: _aadhaarFile,
      previousPhotos: rawPrevPhotos,
      password: _rawPassword,
      status: _rawStatus,
      id: _rawId,
      ...cleanProfile
    } = profile;

    const passwordHash = password ? await bcrypt.hash(password, 12) : null;

    const persistedPrevPhotos = Array.isArray(rawPrevPhotos)
      ? (
          await Promise.all(
            rawPrevPhotos.map((u) =>
              persistDataUrlToUpload(typeof u === "string" ? u : "", "", id)
            )
          )
        ).filter(Boolean)
      : [];

    const firstCategoryPhoto = Object.values(normalizedCategoryPhotos).flat()[0] || "";
    const persistedFeatured = profile.featuredPortfolioImage
      ? await persistDataUrlToUpload(profile.featuredPortfolioImage, "", id)
      : "";

    const doc = {
      ...cleanProfile,
      id,
      email,
      studioName,
      ownerName: cleanProfile.ownerName || fullName || studioName,
      password: passwordHash,
      status: "Pending",
      kycStatus: "Pending",
      active: true,
      createdAt: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      gstCertData: await persistDataUrlToUpload(profile.gstCertData, profile.gstCertFile, id),
      panCardData: await persistDataUrlToUpload(profile.panCardData, profile.panCardFile, id),
      aadhaarCardData: await persistDataUrlToUpload(
        profile.aadhaarCardData,
        profile.aadhaarCardFile,
        id
      ),
      profileImage: await persistDataUrlToUpload(profile.profileImage || "", "", id),
      bannerImage: await persistDataUrlToUpload(profile.bannerImage || "", "", id),
      featuredPortfolioImage: persistedFeatured || persistedPrevPhotos[0] || firstCategoryPhoto || "",
      categoryPhotos: normalizedCategoryPhotos,
      previousPhotos:
        persistedPrevPhotos.length > 0
          ? persistedPrevPhotos
          : Object.values(normalizedCategoryPhotos).flat(),
      registeredAt: new Date().toISOString(),
    };

    await db.collection("decorators").insertOne({ ...doc });
    if (req.body?.skipSession) {
      return res.status(201).json({
        ok: true,
        id,
        user: buildSafeUser(doc, "decorator"),
      });
    }
    const payload = issueSession(res, doc, "decorator");
    return res.status(201).json({ ok: true, id, ...payload });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/auth/logout
router.post("/logout", (_req, res) => {
  clearAuthCookies(res);
  return res.json({ ok: true });
});

// POST /api/v1/auth/refresh
router.post("/refresh", async (req, res, next) => {
  try {
    const token = extractRefreshToken(req);
    if (!token) {
      return sendError(res, 401, "UNAUTHORIZED", "Refresh token missing.");
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(token);
    } catch {
      clearAuthCookies(res);
      return sendError(res, 401, "INVALID_TOKEN", "Refresh token is invalid or expired.");
    }

    const db = await getDb();
    const col = getCollectionForRole(decoded.role);
    const userDoc = await db.collection(col).findOne({ id: decoded.id });
    if (!userDoc) {
      clearAuthCookies(res);
      return sendError(res, 401, "UNAUTHORIZED", "Account no longer exists.");
    }

    const payload = issueSession(res, userDoc, decoded.role);
    return res.json({ ok: true, ...payload });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/auth/change-password
router.post("/change-password", authenticate, async (req, res, next) => {
  try {
    const currentPassword =
      typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
    const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";

    if (!currentPassword || !newPassword) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Current password and new password are required."
      );
    }
    if (newPassword.length < 6) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "New password must be at least 6 characters long."
      );
    }

    const db = await getDb();
    const col = getCollectionForRole(req.user.role);
    const existing = await db.collection(col).findOne({ id: req.user.id });
    if (!existing) {
      return sendError(res, 404, "NOT_FOUND", "Account not found.");
    }

    const valid =
      typeof existing.password === "string" &&
      (await bcrypt.compare(currentPassword, existing.password));
    if (!valid) {
      return sendError(res, 401, "INVALID_CREDENTIALS", "Current password is incorrect.");
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await db
      .collection(col)
      .updateOne(
        { id: req.user.id },
        { $set: { password: passwordHash, updatedAt: new Date().toISOString() } }
      );

    return res.json({ ok: true, message: "Password updated successfully." });
  } catch (err) {
    return next(err);
  }
});

export default router;
