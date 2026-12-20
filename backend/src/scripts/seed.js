import "dotenv/config";
import bcrypt from "bcryptjs";
import { config } from "../config/env.js";
import { closeDb, ensureIndexes, getDb } from "../lib/mongodb.js";

const SEED_CATEGORIES = [
  {
    id: "wedding-0",
    slug: "wedding",
    label: "Wedding Decoration",
    image: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80",
    active: true,
    createdBy: "seed",
  },
  {
    id: "birthday-1",
    slug: "birthday",
    label: "Birthday Decoration",
    image: "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=900&q=80",
    active: true,
    createdBy: "seed",
  },
  {
    id: "haldi-2",
    slug: "haldi",
    label: "Engagement Decoration",
    image: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=900&q=80",
    active: true,
    createdBy: "seed",
  },
  {
    id: "corporate-3",
    slug: "corporate",
    label: "Corporate Events",
    image: "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=900&q=80",
    active: true,
    createdBy: "seed",
  },
  {
    id: "reception-4",
    slug: "reception",
    label: "Home Interior Decoration",
    image: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=900&q=80",
    active: true,
    createdBy: "seed",
  },
  {
    id: "anniversary-5",
    slug: "wedding",
    label: "Anniversary Decoration",
    image: "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=900&q=80",
    active: true,
    createdBy: "seed",
  },
];

async function seedAdmins(db) {
  const superEmail = (process.env.SEED_SUPER_ADMIN_EMAIL || "").trim().toLowerCase();
  const superPassword = process.env.SEED_SUPER_ADMIN_PASSWORD || "";
  const opsEmail = (process.env.SEED_OPS_ADMIN_EMAIL || "").trim().toLowerCase();
  const opsPassword = process.env.SEED_OPS_ADMIN_PASSWORD || "";

  if (!superEmail || !superPassword) {
    console.warn(
      "[SEED] Skipping Super Admin creation: SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD are required."
    );
  } else {
    const existingSuper = await db.collection("admins").findOne({ email: superEmail });
    if (!existingSuper) {
      const passwordHash = await bcrypt.hash(superPassword, 12);
      await db.collection("admins").insertOne({
        id: "admin-super-1",
        role: "admin",
        adminRole: "super_admin",
        name: "Super Admin",
        email: superEmail,
        password: passwordHash,
        createdAt: new Date().toISOString(),
      });
      console.log(`[SEED] Created Super Admin: ${superEmail}`);
    } else {
      console.log(`[SEED] Super Admin already exists: ${superEmail}`);
    }
  }

  if (!opsEmail || !opsPassword) {
    console.warn(
      "[SEED] Skipping Operations Admin creation: SEED_OPS_ADMIN_EMAIL and SEED_OPS_ADMIN_PASSWORD are required."
    );
  } else {
    const existingOps = await db.collection("admins").findOne({ email: opsEmail });
    if (!existingOps) {
      const passwordHash = await bcrypt.hash(opsPassword, 12);
      await db.collection("admins").insertOne({
        id: "admin-ops-1",
        role: "admin",
        adminRole: "operations_admin",
        name: "Operations Admin",
        email: opsEmail,
        password: passwordHash,
        createdAt: new Date().toISOString(),
      });
      console.log(`[SEED] Created Operations Admin: ${opsEmail}`);
    } else {
      console.log(`[SEED] Operations Admin already exists: ${opsEmail}`);
    }
  }
}

async function seedPlatformSettings(db) {
  const existing = await db.collection("platform_settings").findOne({ id: "commission_config" });
  if (!existing) {
    await db.collection("platform_settings").insertOne({
      ...config.defaultPlatformSettings,
      updatedBy: "seed",
      updatedAt: new Date().toISOString(),
    });
    console.log("[SEED] Inserted default platform_settings (commission_config).");
  } else {
    console.log("[SEED] platform_settings already exists.");
  }
}

async function seedCategories(db) {
  const count = await db.collection("categories").countDocuments();
  if (count === 0) {
    await db.collection("categories").insertMany(SEED_CATEGORIES.map((c) => ({ ...c })));
    console.log(`[SEED] Inserted ${SEED_CATEGORIES.length} initial categories.`);
  } else {
    console.log(`[SEED] Categories collection already has ${count} items.`);
  }
}

async function run() {
  try {
    const db = await getDb();
    await ensureIndexes();
    await seedAdmins(db);
    await seedPlatformSettings(db);
    await seedCategories(db);
    console.log("[SEED] Completed successfully.");
  } catch (err) {
    console.error("[SEED] Failed:", err);
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
}

run();
