import { Router, Request, Response } from "express";
import { getDb } from "../lib/mongodb";

const router = Router();

// GET /api/packages
router.get("/", async (req: Request, res: Response) => {
  const decoratorId = typeof req.query.decoratorId === "string" ? req.query.decoratorId : "";
  const category = typeof req.query.category === "string" ? req.query.category : "";
  const maxBudget = typeof req.query.maxBudget === "string" ? req.query.maxBudget : "";

  try {
    const db = await getDb();
    const query: Record<string, unknown> = {};
    if (decoratorId) query.decoratorId = decoratorId;
    if (category && category !== "all") query.category = category;
    if (maxBudget && !Number.isNaN(Number(maxBudget))) {
      query.price = { $lte: Number(maxBudget) };
    }

    const packages = await db
      .collection("packages")
      .find(query, { projection: { _id: 0 } })
      .toArray();
    return res.json({ ok: true, packages });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

// POST /api/packages
router.post("/", async (req: Request, res: Response) => {
  const pkg = req.body || {};
  try {
    const db = await getDb();

    if (pkg.decoratorId) {
      const decorator = await db
        .collection("decorators")
        .findOne({ id: pkg.decoratorId }, { projection: { _id: 0, status: 1 } });
      if (decorator && decorator.status !== "Approved") {
        return res.status(403).json({
          ok: false,
          error: "Decorator must be approved by Admin before creating packages.",
        });
      }
    }

    const doc = {
      ...pkg,
      photos: Array.isArray(pkg.photos) ? pkg.photos : pkg.image ? [pkg.image] : [],
      additionalServices: Array.isArray(pkg.additionalServices) ? pkg.additionalServices : [],
      createdAt: new Date().toISOString(),
    };

    await db.collection("packages").insertOne(doc);
    return res.json({ ok: true, pkg: doc });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

// PUT /api/packages
router.put("/", async (req: Request, res: Response) => {
  const { id, updates } = req.body || {};
  try {
    const db = await getDb();
    await db.collection("packages").updateOne({ id }, { $set: updates });
    return res.json({ ok: true });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

// DELETE /api/packages
router.delete("/", async (req: Request, res: Response) => {
  const { id } = req.body || {};
  try {
    const db = await getDb();
    await db.collection("packages").deleteOne({ id });
    return res.json({ ok: true });
  } catch {
    return res.json({ ok: false, fallback: true });
  }
});

export default router;
