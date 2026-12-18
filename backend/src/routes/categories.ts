import { Router, Request, Response } from "express";
import { getDb } from "../lib/mongodb";
import { CATEGORIES } from "../data/marketplace";
import { requireAdminPermission } from "../lib/adminRbac";

const router = Router();

const SEED_CATEGORIES = CATEGORIES.map((c, idx) => ({
  id: `${c.id}-${idx}`,
  slug: c.id,
  label: c.label,
  image: c.image,
  active: true,
  createdBy: "admin",
}));

// GET /api/categories
router.get("/", async (_req: Request, res: Response) => {
  try {
    const db = await getDb();
    const categories = await db
      .collection("categories")
      .find({}, { projection: { _id: 0 } })
      .toArray();

    if (categories.length === 0) {
      await db.collection("categories").insertMany(SEED_CATEGORIES.map((c) => ({ ...c })));
      return res.json({ ok: true, categories: SEED_CATEGORIES });
    }

    return res.json({ ok: true, categories });
  } catch {
    return res.json({ ok: false, fallback: true, categories: SEED_CATEGORIES });
  }
});

// POST /api/categories
router.post("/", async (req: Request, res: Response) => {
  if (req.headers["x-admin-id"] || req.headers["x-admin-email"]) {
    const admin = await requireAdminPermission(req, res, "category_management");
    if (!admin) return;
  }
  const category = req.body;
  try {
    const db = await getDb();
    await db.collection("categories").insertOne({ ...category });
    return res.json({ ok: true, category });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

// PUT /api/categories
router.put("/", async (req: Request, res: Response) => {
  if (req.headers["x-admin-id"] || req.headers["x-admin-email"]) {
    const admin = await requireAdminPermission(req, res, "category_management");
    if (!admin) return;
  }
  const { id, updates } = req.body || {};
  try {
    const db = await getDb();
    await db.collection("categories").updateOne({ id }, { $set: updates });
    return res.json({ ok: true });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

// DELETE /api/categories
router.delete("/", async (req: Request, res: Response) => {
  if (req.headers["x-admin-id"] || req.headers["x-admin-email"]) {
    const admin = await requireAdminPermission(req, res, "category_management");
    if (!admin) return;
  }
  const { id } = req.body || {};
  try {
    const db = await getDb();
    await db.collection("categories").deleteOne({ id });
    return res.json({ ok: true });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

export default router;
