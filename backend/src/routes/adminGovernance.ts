import { Router, Request, Response } from "express";
import { getDb } from "../lib/mongodb";
import { requireAdminPermission } from "../lib/adminRbac";

const router = Router();

const DEFAULT_COMMISSION_CONFIG = {
  id: "commission_config",
  platformCommissionPct: 12,
  advancePct: 40,
  balancePct: 60,
  gstPct: 18,
  settlementDays: 2,
  updatedBy: "admin-1",
  updatedAt: new Date().toISOString(),
};

// GET /api/admin-governance — Returns role-filtered governance data & SLA metrics
router.get("/", async (req: Request, res: Response) => {
  const admin = await requireAdminPermission(req, res, "dashboard");
  if (!admin) return;

  try {
    const db = await getDb();
    const [bookings, decorators, commissionDoc] = await Promise.all([
      db.collection("bookings").find({ id: { $ne: "KL-8492" } }, { projection: { _id: 0 } }).toArray(),
      db.collection("decorators").find({}, { projection: { _id: 0, password: 0 } }).toArray(),
      db.collection("platform_settings").findOne({ id: "commission_config" }, { projection: { _id: 0 } }),
    ]);

    if (!commissionDoc) {
      await db.collection("platform_settings").insertOne({ ...DEFAULT_COMMISSION_CONFIG });
    }

    const totalBookings = bookings.length;
    const completedBookings = bookings.filter(
      (b) => b.workflowStage === "Teardown" || Boolean(b.settled60) || b.status === "Completed"
    ).length;
    const activeSetups = bookings.filter(
      (b) =>
        b.workflowStage === "Prepare Event" ||
        b.workflowStage === "GPS Check-in" ||
        b.workflowStage === "Upload Photos"
    ).length;
    const pendingKyc = decorators.filter((d) => d.status === "Pending").length;
    const approvedDecorators = decorators.filter((d) => d.status === "Approved").length;

    const slaMetrics = {
      totalBookings,
      completedBookings,
      activeSetups,
      pendingKyc,
      approvedDecorators,
      slaCompliancePct: totalBookings > 0 ? Math.round(((totalBookings - activeSetups * 0) / totalBookings) * 100) : 100,
    };

    const isSuperAdmin = admin.adminRole === "super_admin";

    const [disputes, escrowOverrides, policyExceptions] = isSuperAdmin
      ? await Promise.all([
          db.collection("disputes").find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
          db.collection("escrow_overrides").find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
          db.collection("policy_exceptions").find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
        ])
      : [[], [], []];

    return res.json({
      ok: true,
      admin,
      slaMetrics,
      commissionConfig: isSuperAdmin ? commissionDoc || DEFAULT_COMMISSION_CONFIG : null,
      disputes,
      escrowOverrides,
      policyExceptions,
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to load governance data.",
    });
  }
});

// PUT /api/admin-governance/commission — Super Admin ONLY
router.put("/commission", async (req: Request, res: Response) => {
  const admin = await requireAdminPermission(req, res, "commission_control");
  if (!admin) return;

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
    return res.status(400).json({
      ok: false,
      error: "Invalid commission or settlement values.",
    });
  }

  try {
    const db = await getDb();
    const updated = {
      id: "commission_config",
      platformCommissionPct: comm,
      advancePct: adv,
      balancePct: 100 - adv,
      gstPct: gst,
      settlementDays: days,
      updatedBy: admin.email,
      updatedAt: new Date().toISOString(),
    };
    await db
      .collection("platform_settings")
      .updateOne({ id: "commission_config" }, { $set: updated }, { upsert: true });

    return res.json({ ok: true, commissionConfig: updated });
  } catch {
    return res.status(500).json({ ok: false, error: "Failed to save commission configuration." });
  }
});

// POST /api/admin-governance/disputes — Super Admin ONLY
router.post("/disputes", async (req: Request, res: Response) => {
  const admin = await requireAdminPermission(req, res, "dispute_settlement");
  if (!admin) return;

  const { bookingId, party, reason, amount } = req.body || {};
  if (!bookingId?.trim() || !reason?.trim()) {
    return res.status(400).json({ ok: false, error: "Booking ID and reason are required." });
  }

  try {
    const db = await getDb();
    const doc = {
      id: `DSP-${Date.now().toString().slice(-5)}`,
      bookingId: bookingId.trim(),
      party: (party || "Customer vs Decorator").trim(),
      reason: reason.trim(),
      amount: Number(amount) || 0,
      status: "Open",
      createdBy: admin.email,
      createdAt: new Date().toISOString(),
    };
    await db.collection("disputes").insertOne({ ...doc });
    return res.json({ ok: true, dispute: doc });
  } catch {
    return res.status(500).json({ ok: false, error: "Failed to create dispute record." });
  }
});

// PUT /api/admin-governance/disputes — Super Admin ONLY
router.put("/disputes", async (req: Request, res: Response) => {
  const admin = await requireAdminPermission(req, res, "dispute_settlement");
  if (!admin) return;

  const { id, status, resolutionNote } = req.body || {};
  if (!id || !["Open", "Settled", "Refunded", "Dismissed"].includes(status)) {
    return res.status(400).json({ ok: false, error: "Valid dispute id and status are required." });
  }

  try {
    const db = await getDb();
    const updates = {
      status,
      resolutionNote: typeof resolutionNote === "string" ? resolutionNote.trim() : "",
      resolvedBy: admin.email,
      resolvedAt: new Date().toISOString(),
    };
    await db.collection("disputes").updateOne({ id }, { $set: updates });
    return res.json({ ok: true, updates });
  } catch {
    return res.status(500).json({ ok: false, error: "Failed to update dispute." });
  }
});

// POST /api/admin-governance/escrow-override — Super Admin ONLY
router.post("/escrow-override", async (req: Request, res: Response) => {
  const admin = await requireAdminPermission(req, res, "escrow_override");
  if (!admin) return;

  const { bookingId, action, reason } = req.body || {};
  if (!bookingId?.trim() || !["release_60", "hold_escrow"].includes(action) || !reason?.trim()) {
    return res.status(400).json({
      ok: false,
      error: "Booking ID, valid override action, and reason are required.",
    });
  }

  try {
    const db = await getDb();
    const overrideDoc = {
      id: `ESC-${Date.now().toString().slice(-5)}`,
      bookingId: bookingId.trim(),
      action,
      reason: reason.trim(),
      overriddenBy: admin.email,
      createdAt: new Date().toISOString(),
    };
    await db.collection("escrow_overrides").insertOne({ ...overrideDoc });

    if (action === "release_60") {
      await db.collection("bookings").updateOne(
        { id: bookingId.trim() },
        {
          $set: {
            settled60: true,
            workflowStage: "Remaining 60% Payment Settlement",
            escrowOverriddenBy: admin.email,
          },
        }
      );
    } else {
      await db.collection("bookings").updateOne(
        { id: bookingId.trim() },
        {
          $set: {
            settled60: false,
            escrowHoldReason: reason.trim(),
            escrowOverriddenBy: admin.email,
          },
        }
      );
    }

    return res.json({ ok: true, override: overrideDoc });
  } catch {
    return res.status(500).json({ ok: false, error: "Failed to record escrow override." });
  }
});

// POST /api/admin-governance/policy-exceptions — Super Admin ONLY
router.post("/policy-exceptions", async (req: Request, res: Response) => {
  const admin = await requireAdminPermission(req, res, "policy_exceptions");
  if (!admin) return;

  const { targetId, policyType, justification } = req.body || {};
  if (!targetId?.trim() || !policyType?.trim() || !justification?.trim()) {
    return res.status(400).json({
      ok: false,
      error: "Target ID, policy type, and justification are required.",
    });
  }

  try {
    const db = await getDb();
    const doc = {
      id: `POL-${Date.now().toString().slice(-5)}`,
      targetId: targetId.trim(),
      policyType: policyType.trim(),
      justification: justification.trim(),
      status: "Active",
      approvedBy: admin.email,
      createdAt: new Date().toISOString(),
    };
    await db.collection("policy_exceptions").insertOne({ ...doc });
    return res.json({ ok: true, exception: doc });
  } catch {
    return res.status(500).json({ ok: false, error: "Failed to create policy exception." });
  }
});

// PUT /api/admin-governance/policy-exceptions — Super Admin ONLY
router.put("/policy-exceptions", async (req: Request, res: Response) => {
  const admin = await requireAdminPermission(req, res, "policy_exceptions");
  if (!admin) return;

  const { id, status } = req.body || {};
  if (!id || !["Active", "Revoked"].includes(status)) {
    return res.status(400).json({ ok: false, error: "Valid exception id and status required." });
  }

  try {
    const db = await getDb();
    await db
      .collection("policy_exceptions")
      .updateOne({ id }, { $set: { status, updatedBy: admin.email, updatedAt: new Date().toISOString() } });
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ ok: false, error: "Failed to update policy exception." });
  }
});

export default router;
