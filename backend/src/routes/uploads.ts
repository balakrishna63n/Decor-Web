import { Router, Request, Response } from "express";
import { readFile } from "fs/promises";
import path from "path";
import { UPLOAD_DIR } from "../lib/uploads";

const router = Router();

const MIME_MAP: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  pdf: "application/pdf",
};

// GET /api/uploads/:filename
router.get("/:filename", async (req: Request, res: Response) => {
  try {
    const filenameParam = req.params.filename;
    const filename = Array.isArray(filenameParam) ? filenameParam[0] : filenameParam;
    const safeName = path.basename(filename);
    if (!safeName || safeName !== filename) {
      return res.status(400).json({ error: "Invalid filename" });
    }

    const filePath = path.join(UPLOAD_DIR, safeName);
    const buffer = await readFile(filePath);
    const ext = safeName.split(".").pop()?.toLowerCase() || "";
    const contentType = MIME_MAP[ext] || "application/octet-stream";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return res.status(200).send(buffer);
  } catch {
    return res.status(404).json({ error: "File not found" });
  }
});

export default router;
