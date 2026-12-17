import { Router, Request, Response } from "express";
import multer from "multer";
import { saveBufferToUploads } from "../lib/uploads";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

// POST /api/upload
router.post("/", upload.single("file"), async (req: Request, res: Response) => {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ ok: false, error: "No file provided" });
    }

    const originalExt = file.originalname.split(".").pop() || "";
    const mimeExt = file.mimetype.includes("pdf")
      ? "pdf"
      : file.mimetype.includes("png")
      ? "png"
      : file.mimetype.includes("webp")
      ? "webp"
      : "jpg";
    const ext = originalExt || mimeExt;

    const url = await saveBufferToUploads(file.buffer, ext, file.originalname);
    return res.json({ ok: true, url, fileName: file.originalname });
  } catch {
    return res.status(500).json({ ok: false, error: "Failed to save uploaded file" });
  }
});

export default router;
