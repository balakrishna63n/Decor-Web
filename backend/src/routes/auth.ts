import { Router, Request, Response } from "express";
import { getDb } from "../lib/mongodb";
import { persistDataUrlToUpload } from "../lib/uploads";
import { AdminRole, ROLE_PERMISSIONS } from "../lib/adminRbac";

const router = Router();

const DEFAULT_SUPER_ADMIN = {
  id: "admin-1",
  role: "admin",
  adminRole: "super_admin" as AdminRole,
  name: "Super Admin",
  email: "admin@decoration.studio",
  password: "admin123",
};

const DEFAULT_OPERATIONS_ADMIN = {
  id: "admin-ops-1",
  role: "admin",
  adminRole: "operations_admin" as AdminRole,
  name: "Operations Admin",
  email: "ops@decoration.studio",
  password: "ops123",
};

async function ensureDefaultAdmin() {
  const db = await getDb();
  const existingSuper = await db.collection("admins").findOne({ id: "admin-1" });
  if (!existingSuper) {
    await db.collection("admins").insertOne({ ...DEFAULT_SUPER_ADMIN });
  } else if (!existingSuper.adminRole) {
    await db
      .collection("admins")
      .updateOne({ id: "admin-1" }, { $set: { adminRole: "super_admin" } });
  }

  const existingOps = await db.collection("admins").findOne({ id: "admin-ops-1" });
  if (!existingOps) {
    await db.collection("admins").insertOne({ ...DEFAULT_OPERATIONS_ADMIN });
  }
  return db;
}

// GET /api/auth
router.get("/", async (req: Request, res: Response) => {
  const email = typeof req.query.email === "string" ? req.query.email.trim() : "";
  const id = typeof req.query.id === "string" ? req.query.id.trim() : "";
  try {
    const db = await ensureDefaultAdmin();
    if (id) {
      const adminUser = await db.collection("admins").findOne({ id }, { projection: { _id: 0, password: 0 } });
      if (adminUser) {
        const adminRole: AdminRole =
          adminUser.adminRole === "operations_admin" ? "operations_admin" : "super_admin";
        return res.json({
          ok: true,
          user: { ...adminUser, adminRole, permissions: ROLE_PERMISSIONS[adminRole] },
        });
      }
      const user =
        (await db.collection("decorators").findOne({ id }, { projection: { _id: 0, password: 0 } })) ||
        (await db.collection("customers").findOne({ id }, { projection: { _id: 0, password: 0 } }));
      return res.json({ ok: true, user });
    }
    if (email) {
      const rx = new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
      const adminUser = await db.collection("admins").findOne({ email: rx }, { projection: { _id: 0, password: 0 } });
      if (adminUser) {
        const adminRole: AdminRole =
          adminUser.adminRole === "operations_admin" ? "operations_admin" : "super_admin";
        return res.json({
          ok: true,
          user: { ...adminUser, adminRole, permissions: ROLE_PERMISSIONS[adminRole] },
        });
      }
      const user =
        (await db.collection("decorators").findOne({ email: rx }, { projection: { _id: 0, password: 0 } })) ||
        (await db.collection("customers").findOne({ email: rx }, { projection: { _id: 0, password: 0 } }));
      return res.json({ ok: true, user });
    }
    const admins = await db.collection("admins").find({}, { projection: { _id: 0, password: 0 } }).toArray();
    return res.json({ ok: true, admins });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

// POST /api/auth
router.post("/", async (req: Request, res: Response) => {
  const { action, role, email, password, profile } = req.body || {};

  try {
    const db = await ensureDefaultAdmin();

    if (action === "register") {
      const col = role === "decorator" ? "decorators" : "customers";
      if (profile?.email) {
        const existing = await db
          .collection(col)
          .findOne({ email: new RegExp(`^${profile.email.trim()}$`, "i") });
        if (existing) {
          return res.status(409).json({
            ok: false,
            error: "An account with this email is already registered.",
          });
        }
      }

      const normalizedCategoryPhotos: Record<string, string[]> = {};
      if (profile?.categoryPhotos && typeof profile.categoryPhotos === "object") {
        for (const [tag, urls] of Object.entries(profile.categoryPhotos)) {
          if (Array.isArray(urls) && urls.length > 0) {
            normalizedCategoryPhotos[tag] = (
              await Promise.all(
                urls.map((u) => persistDataUrlToUpload(typeof u === "string" ? u : ""))
              )
            ).filter(Boolean);
          }
        }
      }

      const hasCategoryPhotos = Object.values(normalizedCategoryPhotos).some(
        (arr) => arr.length > 0
      );

      const {
        gstCertFile: _gstFile,
        panCardFile: _panFile,
        aadhaarCardFile: _aadhaarFile,
        previousPhotos: _prevPhotos,
        ...cleanProfile
      } = profile || {};

      const docToInsert: Record<string, unknown> = {
        ...cleanProfile,
        id:
          typeof cleanProfile.id === "string" && cleanProfile.id.trim()
            ? cleanProfile.id.trim()
            : `${role === "decorator" ? "dec" : "cust"}-${Date.now()}`,
        ...(role === "decorator"
          ? {
              status: cleanProfile.status || "Pending",
              createdAt:
                cleanProfile.createdAt ||
                new Date().toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                }),
            }
          : {}),
        gstCertData: await persistDataUrlToUpload(
          profile?.gstCertData,
          profile?.gstCertFile
        ),
        panCardData: await persistDataUrlToUpload(
          profile?.panCardData,
          profile?.panCardFile
        ),
        aadhaarCardData: await persistDataUrlToUpload(
          profile?.aadhaarCardData,
          profile?.aadhaarCardFile
        ),
        profileImage: await persistDataUrlToUpload(profile?.profileImage || ""),
        categoryPhotos: normalizedCategoryPhotos,
        registeredAt: new Date().toISOString(),
      };

      if (!hasCategoryPhotos && Array.isArray(_prevPhotos) && _prevPhotos.length > 0) {
        docToInsert.previousPhotos = (
          await Promise.all(
            _prevPhotos.map((u: unknown) =>
              persistDataUrlToUpload(typeof u === "string" ? u : "")
            )
          )
        ).filter(Boolean);
      }

      await db.collection(col).insertOne(docToInsert);
      return res.json({ ok: true, id: profile?.id, storedInMongo: true });
    }

    const rx = new RegExp(`^${email?.trim()}$`, "i");
    const admin = await db.collection("admins").findOne({ email: rx });
    if (admin && admin.password === password) {
      const adminRole: AdminRole =
        admin.adminRole === "operations_admin" ? "operations_admin" : "super_admin";
      return res.json({
        ok: true,
        session: {
          role: "admin",
          adminRole,
          permissions: ROLE_PERMISSIONS[adminRole],
          id: admin.id,
          name: admin.name,
          email: admin.email,
        },
      });
    }

    const dec = await db.collection("decorators").findOne({ email: rx });
    if (dec && (!dec.password || dec.password === password)) {
      if (dec.status === "Rejected") {
        return res.status(403).json({
          ok: false,
          error: "Your decorator application was rejected by Admin.",
        });
      }
      return res.json({
        ok: true,
        session: { role: "decorator", id: dec.id, name: dec.studioName, email: dec.email },
      });
    }

    const cust = await db.collection("customers").findOne({ email: rx });
    if (cust && (!cust.password || cust.password === password)) {
      return res.json({
        ok: true,
        session: { role: "customer", id: cust.id, name: cust.name, email: cust.email },
      });
    }

    return res.status(401).json({ ok: false, error: "Invalid email or password" });
  } catch (err) {
    if (action === "register") {
      return res.status(500).json({
        ok: false,
        error:
          err instanceof Error
            ? `MongoDB error: ${err.message}`
            : "Failed to save registration in MongoDB.",
      });
    }
    return res.json({ ok: false, fallback: true });
  }
});

// PUT /api/auth
router.put("/", async (req: Request, res: Response) => {
  const {
    id,
    role,
    email,
    password,
    currentPassword,
    name,
    phone,
    gender,
    dateOfBirth,
    city,
    profileImage,
    addresses,
    notificationPreferences,
    savedDecoratorIds,
  } = req.body || {};
  try {
    const db = await ensureDefaultAdmin();
    const col = role === "admin" ? "admins" : role === "decorator" ? "decorators" : "customers";

    if (!id || typeof id !== "string") {
      return res.status(400).json({ ok: false, error: "Account id is required." });
    }

    const existing = await db.collection(col).findOne({ id });
    if (!existing) {
      return res.status(404).json({ ok: false, error: "Account not found." });
    }

    const updates: Record<string, unknown> = {};

    if (typeof email === "string" && email.trim()) {
      const trimmedEmail = email.trim();
      if (trimmedEmail.toLowerCase() !== String(existing.email || "").toLowerCase()) {
        const rx = new RegExp(`^${trimmedEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
        const duplicate = await db.collection(col).findOne({ email: rx, id: { $ne: id } });
        if (duplicate) {
          return res.status(409).json({
            ok: false,
            error: "Another account is already using this email address.",
          });
        }
      }
      updates.email = trimmedEmail;
    }

    if (typeof password === "string" && password.trim()) {
      if (typeof currentPassword === "string" && existing.password && existing.password !== currentPassword) {
        return res.status(401).json({
          ok: false,
          error: "Current password is incorrect.",
        });
      }
      updates.password = password.trim();
    }

    if (typeof name === "string" && name.trim()) {
      updates[role === "decorator" ? "studioName" : "name"] = name.trim();
    }

    if (role !== "admin" && role !== "decorator") {
      if (typeof phone === "string") updates.phone = phone.trim();
      if (typeof gender === "string") updates.gender = gender.trim();
      if (typeof dateOfBirth === "string") updates.dateOfBirth = dateOfBirth.trim();
      if (typeof city === "string") updates.city = city.trim();
      if (typeof profileImage === "string") {
        updates.profileImage = profileImage.startsWith("data:")
          ? await persistDataUrlToUpload(profileImage)
          : profileImage.trim();
      }
      if (Array.isArray(addresses)) {
        updates.addresses = addresses;
      }
      if (notificationPreferences && typeof notificationPreferences === "object") {
        updates.notificationPreferences = notificationPreferences;
      }
      if (Array.isArray(savedDecoratorIds)) {
        updates.savedDecoratorIds = savedDecoratorIds.filter((d): d is string => typeof d === "string");
      }
      updates.updatedAt = new Date().toISOString();
    }

    if (Object.keys(updates).length > 0) {
      await db.collection(col).updateOne({ id }, { $set: updates });
    }

    const updatedUser = await db
      .collection(col)
      .findOne({ id }, { projection: { _id: 0, password: 0 } });

    return res.json({ ok: true, updates, user: updatedUser });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

// DELETE /api/auth
router.delete("/", async (req: Request, res: Response) => {
  const { id, role } = req.body || {};
  try {
    const db = await getDb();
    const col = role === "admin" ? "admins" : role === "decorator" ? "decorators" : "customers";
    await db.collection(col).deleteOne({ id });
    return res.json({ ok: true });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

export default router;
