import { Router } from "express";
import bcrypt from "bcryptjs";
import { getDb } from "../lib/mongodb.js";
import { sendError } from "../lib/errors.js";
import {
  isEmailTaken,
  isValidEmail,
  normalizeEmail,
  validatePasswordStrength,
} from "../lib/accounts.js";
import { setAuthCookies, signAccessToken, signRefreshToken } from "../lib/jwt.js";
import {
  adminAccountUpdateSchema,
  adminPasswordUpdateSchema,
  parseBody,
} from "../lib/validators.js";
import { getPermissionsForRole, normalizeAdminRole } from "../lib/rbac.js";
import { getPlatformSettings } from "../lib/settings.js";
import { authenticate, requireAdminPermission } from "../middleware/auth.js";

const router = Router();

// BUG-17: SLA helper using Asia/Kolkata business date
export function getBusinessDateIST(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function isBookingCompletedForSla(b) {
  return (
    b?.workflowStage === "Teardown" ||
    b?.status === "Completed" ||
    b?.status === "Closed" ||
    b?.teardownDone === true
  );
}

export function computeSlaMetrics(bookings, decorators = [], businessDateIst = getBusinessDateIST()) {
  const totalBookings = bookings.length;
  const completedBookings = bookings.filter(isBookingCompletedForSla).length;
  const activeSetups = bookings.filter(
    (b) =>
      b.workflowStage === "Prepare Event" ||
      b.workflowStage === "GPS Check-in" ||
      b.workflowStage === "Upload Photos"
  ).length;
  const pendingKyc = decorators.filter((d) => d.status === "Pending").length;
  const approvedDecorators = decorators.filter((d) => d.status === "Approved").length;

  let eligibleCount = 0;
  let overdueCount = 0;
  for (const b of bookings) {
    if (b.status === "Pending Payment" || b.workflowStage === "Pending Payment") {
      continue;
    }
    eligibleCount++;
    if (isBookingCompletedForSla(b)) {
      continue;
    }
    const rawDate = String(b.eventDate || b.date || "").trim();
    const match = rawDate.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match && match[1] < businessDateIst) {
      overdueCount++;
    }
  }

  const slaCompliancePct =
    eligibleCount > 0
      ? Math.round(((eligibleCount - overdueCount) / eligibleCount) * 100)
      : 100;

  return {
    totalBookings,
    eligibleBookings: eligibleCount,
    overdueBookings: overdueCount,
    completedBookings,
    activeSetups,
    pendingKyc,
    approvedDecorators,
    slaCompliancePct,
  };
}

// All /api/v1/admin/* endpoints require a verified JWT
router.use(authenticate);

// GET /api/v1/admin/users — Super Admin only
router.get("/users", (req, res, next) => {
  if (req.user.role !== "admin" || req.user.adminRole !== "super_admin") {
    return sendError(res, 403, "FORBIDDEN", "Super Admin access required.");
  }
  return next();
}, async (_req, res, next) => {
  try {
    const db = await getDb();
    const [admins, customers, decorators] = await Promise.all([
      db.collection("admins").find({}, { projection: { _id: 0, password: 0 } }).toArray(),
      db.collection("customers").find({}, { projection: { _id: 0, password: 0 } }).toArray(),
      db
        .collection("decorators")
        .find(
          {},
          {
            projection: {
              _id: 0,
              password: 0,
              pan: 0,
              aadhaar: 0,
              gst: 0,
              panCardData: 0,
              panCardFile: 0,
              aadhaarCardData: 0,
              aadhaarCardFile: 0,
              gstCertData: 0,
              gstCertFile: 0,
              bankAccountName: 0,
              bankName: 0,
              bankAccountNumber: 0,
              ifsc: 0,
            },
          }
        )
        .toArray(),
    ]);

    return res.json({
      ok: true,
      admins: admins.map((a) => {
        const adminRole = normalizeAdminRole(a.adminRole);
        return { ...a, adminRole, permissions: getPermissionsForRole(adminRole) };
      }),
      customers,
      decorators,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/admin/dashboard
router.get("/dashboard", requireAdminPermission("dashboard"), async (req, res, next) => {
  try {
    const db = await getDb();
    const [bookings, decorators, commissionConfig, customers] = await Promise.all([
      db.collection("bookings").find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
      db.collection("decorators").find({}, { projection: { _id: 0, password: 0 } }).toArray(),
      getPlatformSettings(),
      db.collection("customers").find({}, { projection: { _id: 0, password: 0 } }).toArray(),
    ]);

    const slaMetrics = computeSlaMetrics(bookings, decorators);

    const isSuperAdmin = req.user.adminRole === "super_admin";

    const [disputes, escrowOverrides, policyExceptions] = isSuperAdmin
      ? await Promise.all([
          db.collection("disputes").find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
          db.collection("escrow_overrides").find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
          db.collection("policy_exceptions").find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
        ])
      : [[], [], []];

    const safeDecorators = decorators.map(({ password, ...rest }) => ({
      ...rest,
      hasPassword: Boolean(password),
    }));

    return res.json({
      ok: true,
      admin: req.user,
      slaMetrics,
      commissionConfig: isSuperAdmin ? commissionConfig : null,
      disputes,
      escrowOverrides,
      policyExceptions,
      decorators: safeDecorators,
      bookings,
      customers,
    });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/v1/admin/settings/commission
router.put(
  "/settings/commission",
  requireAdminPermission("commission_control"),
  async (req, res, next) => {
    try {
      const { platformCommissionPct, advancePct, gstPct, settlementDays } = req.body || {};
      const comm = Number(platformCommissionPct);
      const adv = Number(advancePct);
      const gst = Number(gstPct);
      const days = Number(settlementDays);

      if (
        Number.isNaN(comm) || comm < 0 || comm > 50 ||
        Number.isNaN(adv) || adv < 10 || adv > 90 ||
        Number.isNaN(gst) || gst < 0 || gst > 30 ||
        Number.isNaN(days) || days < 0 || days > 30
      ) {
        return sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Invalid commission or settlement values."
        );
      }

      const db = await getDb();
      const updated = {
        id: "commission_config",
        platformCommissionPct: comm,
        advancePct: adv,
        balancePct: 100 - adv,
        gstPct: gst,
        settlementDays: days,
        updatedBy: req.user.email,
        updatedAt: new Date().toISOString(),
      };

      await db
        .collection("platform_settings")
        .updateOne({ id: "commission_config" }, { $set: updated }, { upsert: true });

      return res.json({ ok: true, commissionConfig: updated });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/v1/admin/disputes
router.get("/disputes", requireAdminPermission("dispute_settlement"), async (_req, res, next) => {
  try {
    const db = await getDb();
    const disputes = await db
      .collection("disputes")
      .find({}, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
    return res.json({ ok: true, disputes });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/admin/disputes
router.post("/disputes", requireAdminPermission("dispute_settlement"), async (req, res, next) => {
  try {
    const { bookingId, party, reason, amount } = req.body || {};
    if (!bookingId?.trim() || !reason?.trim()) {
      return sendError(res, 400, "VALIDATION_ERROR", "Booking ID and reason are required.");
    }

    const db = await getDb();
    const doc = {
      id: `DSP-${Date.now().toString().slice(-5)}`,
      bookingId: bookingId.trim(),
      party: (party || "Customer vs Decorator").trim(),
      reason: reason.trim(),
      amount: Number(amount) || 0,
      status: "Open",
      createdBy: req.user.email,
      createdAt: new Date().toISOString(),
    };

    await db.collection("disputes").insertOne({ ...doc });
    return res.status(201).json({ ok: true, dispute: doc });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/v1/admin/disputes/:disputeId
router.put(
  "/disputes/:disputeId",
  requireAdminPermission("dispute_settlement"),
  async (req, res, next) => {
    try {
      const { disputeId } = req.params;
      const { status, resolutionNote } = req.body || {};
      if (!["Open", "Settled", "Refunded", "Dismissed"].includes(status)) {
        return sendError(res, 400, "VALIDATION_ERROR", "Valid dispute status is required.");
      }

      const db = await getDb();
      const updates = {
        status,
        resolutionNote: typeof resolutionNote === "string" ? resolutionNote.trim() : "",
        resolvedBy: req.user.email,
        resolvedAt: new Date().toISOString(),
      };
      const result = await db
        .collection("disputes")
        .updateOne({ id: disputeId }, { $set: updates });

      if (result.matchedCount === 0) {
        return sendError(res, 404, "NOT_FOUND", "Dispute not found.");
      }
      return res.json({ ok: true, updates });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/v1/admin/escrow-overrides
router.get(
  "/escrow-overrides",
  requireAdminPermission("escrow_override"),
  async (_req, res, next) => {
    try {
      const db = await getDb();
      const escrowOverrides = await db
        .collection("escrow_overrides")
        .find({}, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .toArray();
      return res.json({ ok: true, escrowOverrides });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/v1/admin/bookings/:bookingId/escrow-overrides
router.post(
  "/bookings/:bookingId/escrow-overrides",
  requireAdminPermission("escrow_override"),
  async (req, res, next) => {
    try {
      const { bookingId } = req.params;
      const { action, reason } = req.body || {};
      if (!["release_60", "hold_escrow"].includes(action) || !reason?.trim()) {
        return sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Valid override action ('release_60' or 'hold_escrow') and reason are required."
        );
      }

      const db = await getDb();
      const booking = await db.collection("bookings").findOne({ id: bookingId });
      if (!booking) {
        return sendError(res, 404, "NOT_FOUND", "Booking not found.");
      }

      const overrideDoc = {
        id: `ESC-${Date.now().toString().slice(-5)}`,
        bookingId,
        action,
        reason: reason.trim(),
        overriddenBy: req.user.email,
        createdAt: new Date().toISOString(),
      };
      await db.collection("escrow_overrides").insertOne({ ...overrideDoc });

      if (action === "release_60") {
        await db.collection("bookings").updateOne(
          { id: bookingId },
          {
            $set: {
              settled60: true,
              workflowStage: "Remaining 60% Payment Settlement",
              escrowOverriddenBy: req.user.email,
            },
          }
        );
      } else {
        await db.collection("bookings").updateOne(
          { id: bookingId },
          {
            $set: {
              settled60: false,
              escrowHoldReason: reason.trim(),
              escrowOverriddenBy: req.user.email,
            },
          }
        );
      }

      return res.status(201).json({ ok: true, override: overrideDoc });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/v1/admin/policy-exceptions
router.get(
  "/policy-exceptions",
  requireAdminPermission("policy_exceptions"),
  async (_req, res, next) => {
    try {
      const db = await getDb();
      const policyExceptions = await db
        .collection("policy_exceptions")
        .find({}, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .toArray();
      return res.json({ ok: true, policyExceptions });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/v1/admin/policy-exceptions
router.post(
  "/policy-exceptions",
  requireAdminPermission("policy_exceptions"),
  async (req, res, next) => {
    try {
      const { targetId, policyType, justification } = req.body || {};
      if (!targetId?.trim() || !policyType?.trim() || !justification?.trim()) {
        return sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Target ID, policy type, and justification are required."
        );
      }

      const db = await getDb();
      const doc = {
        id: `POL-${Date.now().toString().slice(-5)}`,
        targetId: targetId.trim(),
        policyType: policyType.trim(),
        justification: justification.trim(),
        status: "Active",
        approvedBy: req.user.email,
        createdAt: new Date().toISOString(),
      };
      await db.collection("policy_exceptions").insertOne({ ...doc });
      return res.status(201).json({ ok: true, exception: doc });
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/v1/admin/policy-exceptions/:exceptionId
router.put(
  "/policy-exceptions/:exceptionId",
  requireAdminPermission("policy_exceptions"),
  async (req, res, next) => {
    try {
      const { exceptionId } = req.params;
      const { status } = req.body || {};
      if (!["Active", "Revoked"].includes(status)) {
        return sendError(res, 400, "VALIDATION_ERROR", "Valid status ('Active' or 'Revoked') is required.");
      }

      const db = await getDb();
      const result = await db
        .collection("policy_exceptions")
        .updateOne(
          { id: exceptionId },
          { $set: { status, updatedBy: req.user.email, updatedAt: new Date().toISOString() } }
        );
      if (result.matchedCount === 0) {
        return sendError(res, 404, "NOT_FOUND", "Policy exception not found.");
      }
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/v1/admin/decorators/:decoratorId/kyc-status
router.put(
  "/decorators/:decoratorId/kyc-status",
  requireAdminPermission("decorator_kyc"),
  async (req, res, next) => {
    try {
      const { decoratorId } = req.params;
      const { status, reviewNote } = req.body || {};
      if (!["Approved", "Rejected", "Pending"].includes(status)) {
        return sendError(res, 400, "VALIDATION_ERROR", "Valid KYC status is required.");
      }

      const db = await getDb();
      const updateFields = {
        status,
        kycStatus: status,
        reviewedAt: new Date().toISOString(),
        reviewedBy: req.user.email,
      };
      if (typeof reviewNote === "string") {
        updateFields.reviewNote = reviewNote.trim();
      }

      const updateOps = { $set: updateFields };
      if (status === "Rejected") {
        updateOps.$inc = { tokenVersion: 1 };
      }
      const result = await db
        .collection("decorators")
        .updateOne({ id: decoratorId }, updateOps);
      if (result.matchedCount === 0) {
        return sendError(res, 404, "NOT_FOUND", "Decorator not found.");
      }
      return res.json({ ok: true, status, reviewNote: updateFields.reviewNote || "" });
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/v1/admin/decorators/:decoratorId/kyc-documents/:docType
router.delete(
  "/decorators/:decoratorId/kyc-documents/:docType",
  requireAdminPermission("decorator_kyc"),
  async (req, res, next) => {
    try {
      const { decoratorId, docType } = req.params;
      const unsetMap = {};
      if (docType === "gst") {
        unsetMap.gstCertFile = "";
        unsetMap.gstCertData = "";
      } else if (docType === "pan") {
        unsetMap.panCardFile = "";
        unsetMap.panCardData = "";
      } else if (docType === "aadhaar") {
        unsetMap.aadhaarCardFile = "";
        unsetMap.aadhaarCardData = "";
      } else {
        return sendError(res, 400, "VALIDATION_ERROR", "Invalid document type.");
      }

      const db = await getDb();
      const result = await db
        .collection("decorators")
        .updateOne({ id: decoratorId }, { $set: unsetMap });
      if (result.matchedCount === 0) {
        return sendError(res, 404, "NOT_FOUND", "Decorator not found.");
      }
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/v1/admin/decorators/:decoratorId/portfolio-photos/:photoId
router.delete(
  "/decorators/:decoratorId/portfolio-photos/:photoId",
  requireAdminPermission("portfolio_verification"),
  async (req, res, next) => {
    try {
      const { decoratorId, photoId } = req.params;
      const decodedPhoto = decodeURIComponent(photoId);

      const db = await getDb();
      const dec = await db.collection("decorators").findOne({ id: decoratorId });
      if (!dec) {
        return sendError(res, 404, "NOT_FOUND", "Decorator not found.");
      }

      const matchesPhoto = (u) => {
        if (typeof u !== "string") return false;
        return u === decodedPhoto || u.endsWith(`/${decodedPhoto}`);
      };

      const nextPrev = Array.isArray(dec.previousPhotos)
        ? dec.previousPhotos.filter((u) => !matchesPhoto(u))
        : [];

      const nextCat = {};
      if (dec.categoryPhotos && typeof dec.categoryPhotos === "object") {
        for (const [k, urls] of Object.entries(dec.categoryPhotos)) {
          if (Array.isArray(urls)) {
            nextCat[k] = urls.filter((u) => !matchesPhoto(u));
          }
        }
      }

      await db
        .collection("decorators")
        .updateOne(
          { id: decoratorId },
          { $set: { previousPhotos: nextPrev, categoryPhotos: nextCat } }
        );

      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/v1/admin/customers/:customerId/status
router.put(
  "/customers/:customerId/status",
  requireAdminPermission("dashboard"),
  async (req, res, next) => {
    try {
      const { customerId } = req.params;
      if (typeof req.body?.active !== "boolean") {
        return sendError(res, 400, "VALIDATION_ERROR", "Boolean 'active' field is required.");
      }

      const db = await getDb();
      const custUpdateOps = {
        $set: {
          active: req.body.active,
          updatedBy: req.user.email,
          updatedAt: new Date().toISOString(),
        },
      };
      if (req.body.active === false) {
        custUpdateOps.$inc = { tokenVersion: 1 };
      }
      const result = await db.collection("customers").updateOne(
        { id: customerId },
        custUpdateOps
      );
      if (result.matchedCount === 0) {
        return sendError(res, 404, "NOT_FOUND", "Customer not found.");
      }
      return res.json({ ok: true, id: customerId, active: req.body.active });
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/v1/admin/decorators/:decoratorId/active-status
router.put(
  "/decorators/:decoratorId/active-status",
  requireAdminPermission("decorator_kyc"),
  async (req, res, next) => {
    try {
      const { decoratorId } = req.params;
      if (typeof req.body?.active !== "boolean") {
        return sendError(res, 400, "VALIDATION_ERROR", "Boolean 'active' field is required.");
      }

      const db = await getDb();
      const decUpdateOps = {
        $set: {
          active: req.body.active,
          updatedBy: req.user.email,
          updatedAt: new Date().toISOString(),
        },
      };
      if (req.body.active === false) {
        decUpdateOps.$inc = { tokenVersion: 1 };
      }
      const result = await db.collection("decorators").updateOne(
        { id: decoratorId },
        decUpdateOps
      );
      if (result.matchedCount === 0) {
        return sendError(res, 404, "NOT_FOUND", "Decorator not found.");
      }
      return res.json({ ok: true, id: decoratorId, active: req.body.active });
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/v1/admin/decorators/:decoratorId
router.delete(
  "/decorators/:decoratorId",
  requireAdminPermission("decorator_kyc"),
  async (req, res, next) => {
    try {
      const { decoratorId } = req.params;
      const db = await getDb();
      const result = await db.collection("decorators").deleteOne({ id: decoratorId });
      if (result.deletedCount === 0) {
        return sendError(res, 404, "NOT_FOUND", "Decorator not found.");
      }
      await Promise.all([
        db.collection("packages").deleteMany({ decoratorId }),
        db.collection("decorator_availability").deleteMany({ decoratorId }),
        db.collection("decorator_capacity").deleteMany({ decoratorId }),
      ]);
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

// Admin Account Settings: profile, login email, primary mobile, up to 3 additional numbers, password reset/create
function normalizeTenDigitPhone(raw) {
  return String(raw || "").replace(/\D/g, "");
}

function buildAdminAccountPayload(doc) {
  const adminRole = normalizeAdminRole(doc.adminRole);
  const additionalPhones = Array.isArray(doc.additionalPhones)
    ? doc.additionalPhones
        .map((n) => normalizeTenDigitPhone(n))
        .filter(Boolean)
        .slice(0, 3)
    : [];
  return {
    id: doc.id,
    role: "admin",
    adminRole,
    permissions: getPermissionsForRole(adminRole),
    name: doc.name || "Admin",
    email: doc.email || "",
    phone: normalizeTenDigitPhone(doc.phone || ""),
    additionalPhones,
    hasPassword: Boolean(doc.password),
    updatedAt: doc.updatedAt || doc.createdAt || null,
  };
}

function reissueAdminTokens(res, req, adminDoc) {
  const adminRole = normalizeAdminRole(adminDoc.adminRole);
  const tokenVersion = Number.isFinite(Number(adminDoc.tokenVersion))
    ? Number(adminDoc.tokenVersion)
    : 0;
  const accessToken = signAccessToken({
    id: adminDoc.id,
    role: "admin",
    adminRole,
    email: adminDoc.email,
    tokenVersion,
  });
  const refreshToken = signRefreshToken({
    id: adminDoc.id,
    role: "admin",
    tokenVersion,
  });
  setAuthCookies(res, accessToken, refreshToken);
  const isMobile = String(req?.headers?.["x-client-platform"] || "").trim().toLowerCase() === "mobile";
  return {
    accessToken,
    ...(isMobile ? { refreshToken } : {}),
  };
}

// GET /api/v1/admin/settings/account
router.get(
  "/settings/account",
  requireAdminPermission("account_settings"),
  async (req, res, next) => {
    try {
      const db = await getDb();
      const adminDoc = await db
        .collection("admins")
        .findOne({ id: req.user.id }, { projection: { _id: 0 } });
      if (!adminDoc) {
        return sendError(res, 404, "NOT_FOUND", "Admin account not found.");
      }
      return res.json({ ok: true, account: buildAdminAccountPayload(adminDoc) });
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/v1/admin/settings/account
router.put(
  "/settings/account",
  requireAdminPermission("account_settings"),
  async (req, res, next) => {
    try {
      const input = parseBody(adminAccountUpdateSchema, req.body);
      const nextEmail = normalizeEmail(input.email);
      if (!isValidEmail(nextEmail)) {
        return sendError(res, 400, "VALIDATION_ERROR", "Please enter a valid email address.");
      }

      const primaryPhone = normalizeTenDigitPhone(input.phone);
      if (!/^\d{10}$/.test(primaryPhone)) {
        return sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Primary mobile number must be exactly 10 digits."
        );
      }

      const rawAdditional = Array.isArray(input.additionalPhones) ? input.additionalPhones : [];
      if (rawAdditional.length > 3) {
        return sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "You can add a maximum of 3 additional phone numbers."
        );
      }

      // First additional number is REQUIRED; 2nd and 3rd are OPTIONAL (validated if entered)
      const firstAdditional = normalizeTenDigitPhone(rawAdditional[0] || "");
      if (!/^\d{10}$/.test(firstAdditional)) {
        return sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Additional mobile number 1 is required and must be exactly 10 digits."
        );
      }

      const additionalPhones = [firstAdditional];
      for (let i = 1; i < 3; i += 1) {
        const cleaned = normalizeTenDigitPhone(rawAdditional[i] || "");
        if (!cleaned) continue;
        if (!/^\d{10}$/.test(cleaned)) {
          return sendError(
            res,
            400,
            "VALIDATION_ERROR",
            `Additional mobile number ${i + 1} must be exactly 10 digits.`
          );
        }
        additionalPhones.push(cleaned);
      }

      const db = await getDb();
      const existing = await db.collection("admins").findOne({ id: req.user.id });
      if (!existing) {
        return sendError(res, 404, "NOT_FOUND", "Admin account not found.");
      }

      if (nextEmail !== normalizeEmail(existing.email || "")) {
        const taken = await isEmailTaken(db, nextEmail, req.user.id);
        if (taken) {
          return sendError(
            res,
            409,
            "EMAIL_EXISTS",
            "Another account is already using this email address."
          );
        }
      }

      const now = new Date().toISOString();
      const updates = {
        email: nextEmail,
        phone: primaryPhone,
        additionalPhones,
        updatedAt: now,
        ...(input.name ? { name: input.name } : {}),
      };

      await db.collection("admins").updateOne({ id: req.user.id }, { $set: updates });
      const updated = await db.collection("admins").findOne({ id: req.user.id });
      const account = buildAdminAccountPayload(updated);
      const tokenBundle = reissueAdminTokens(res, req, updated);

      return res.json({
        ok: true,
        message: "Admin account settings updated successfully.",
        account,
        session: {
          role: "admin",
          id: account.id,
          name: account.name,
          email: account.email,
          adminRole: account.adminRole,
          permissions: account.permissions,
        },
        user: {
          id: account.id,
          role: "admin",
          adminRole: account.adminRole,
          permissions: account.permissions,
          name: account.name,
          email: account.email,
          phone: account.phone,
          additionalPhones: account.additionalPhones,
        },
        ...tokenBundle,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/v1/admin/settings/account/password
router.post(
  "/settings/account/password",
  requireAdminPermission("account_settings"),
  async (req, res, next) => {
    try {
      const input = parseBody(adminPasswordUpdateSchema, req.body);
      const pwError = validatePasswordStrength(input.newPassword);
      if (pwError) {
        return sendError(res, 400, "VALIDATION_ERROR", pwError);
      }
      if (
        input.confirmPassword !== undefined &&
        input.confirmPassword !== "" &&
        input.confirmPassword !== input.newPassword
      ) {
        return sendError(res, 400, "VALIDATION_ERROR", "New password and confirm password do not match.");
      }

      const db = await getDb();
      const existing = await db.collection("admins").findOne({ id: req.user.id });
      if (!existing) {
        return sendError(res, 404, "NOT_FOUND", "Admin account not found.");
      }

      const hasExistingPassword =
        typeof existing.password === "string" && existing.password.length > 0;
      if (hasExistingPassword) {
        if (!input.currentPassword) {
          return sendError(
            res,
            400,
            "VALIDATION_ERROR",
            "Current password is required to reset your password."
          );
        }
        const valid = await bcrypt.compare(input.currentPassword, existing.password);
        if (!valid) {
          return sendError(res, 401, "INVALID_CREDENTIALS", "Current password is incorrect.");
        }
      }

      const passwordHash = await bcrypt.hash(input.newPassword, 12);
      const nextTokenVersion = (existing.tokenVersion ?? 0) + 1;
      const now = new Date().toISOString();
      await db.collection("admins").updateOne(
        { id: req.user.id },
        {
          $set: { password: passwordHash, updatedAt: now },
          $inc: { tokenVersion: 1 },
        }
      );

      const updated = { ...existing, password: passwordHash, tokenVersion: nextTokenVersion };
      const tokenBundle = reissueAdminTokens(res, req, updated);

      return res.json({
        ok: true,
        message: hasExistingPassword
          ? "Admin password updated successfully. Older sessions have been signed out."
          : "New admin password created successfully.",
        ...tokenBundle,
      });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
