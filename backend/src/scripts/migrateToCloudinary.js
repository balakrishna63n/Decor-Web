import fs from "node:fs";
import path from "node:path";
import { config } from "../config/env.js";
import {
  getCloudinaryAssetMetadata,
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
} from "../lib/cloudinary.js";
import { closeDb, getDb } from "../lib/mongodb.js";

// Stage 8: Controlled, resumable, idempotent legacy-to-Cloudinary migration script.
// DEFAULTS TO DRY-RUN. Never deletes source bytes or MongoDB `data` fields.
// Usage:
//   Dry-run (default): node src/scripts/migrateToCloudinary.js
//   Live (local/staging): node src/scripts/migrateToCloudinary.js --apply --confirm-backup --batch-size=5 --concurrency=2
//   Live (production): add --allow-production (only after verified backup + staging test!)

function parseArgs(argv) {
  const args = new Set(argv);
  const readNum = (prefix, fallback, min, max) => {
    const found = argv.find((a) => a.startsWith(prefix));
    if (!found) return fallback;
    const n = Number(found.slice(prefix.length));
    return Number.isFinite(n) && n >= min && n <= max ? Math.floor(n) : fallback;
  };
  const readStr = (prefix) => {
    const found = argv.find((a) => a.startsWith(prefix));
    return found ? found.slice(prefix.length).trim() : "";
  };

  return {
    apply: args.has("--apply"),
    confirmBackup: args.has("--confirm-backup"),
    allowProduction: args.has("--allow-production"),
    batchSize: readNum("--batch-size=", 10, 1, 50),
    concurrency: readNum("--concurrency=", 2, 1, 5),
    limit: readNum("--limit=", 0, 0, 100000),
    reportPath: readStr("--report="),
  };
}

function inferFolderKey(doc) {
  const mime = String(doc?.mimeType || "").toLowerCase();
  if (mime === "application/pdf" || doc?.visibility === "private") return "documents";
  return "gallery";
}

function extractBuffer(data) {
  if (!data) return null;
  if (Buffer.isBuffer(data)) return data;
  if (data.buffer) return Buffer.from(data.buffer);
  if (typeof data === "string") return Buffer.from(data, "base64");
  return null;
}

async function runWithConcurrency(items, concurrency, worker) {
  let index = 0;
  const results = [];
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (index < items.length) {
      const current = index++;
      results[current] = await worker(items[current]);
    }
  });
  await Promise.all(runners);
  return results;
}

async function migrate() {
  const opts = parseArgs(process.argv.slice(2));
  const dryRun = !opts.apply;

  if (!dryRun && !opts.confirmBackup) {
    throw new Error(
      "Refusing to run live migration without --confirm-backup. Run in dry-run mode first and verify MongoDB backups."
    );
  }
  if (!dryRun && config.isProduction && !opts.allowProduction) {
    throw new Error(
      "Refusing to run live migration in production without --allow-production."
    );
  }
  if (!dryRun && !isCloudinaryConfigured()) {
    throw new Error(
      "Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) must be configured for --apply."
    );
  }

  const db = await getDb();
  const query = {
    $or: [{ storageProvider: { $exists: false } }, { storageProvider: { $ne: "cloudinary" } }],
  };

  let cursor = db.collection("files").find(query).sort({ createdAt: 1 });
  if (opts.limit > 0) cursor = cursor.limit(opts.limit);
  const candidates = await cursor.toArray();

  const report = {
    mode: dryRun ? "dry-run" : "apply",
    startedAt: new Date().toISOString(),
    cloudinaryConfigured: isCloudinaryConfigured(),
    batchSize: opts.batchSize,
    concurrency: opts.concurrency,
    counts: {
      eligible: 0,
      skipped: 0,
      migrated: 0,
      failed: 0,
      unverified: 0,
    },
    files: [],
  };

  for (let start = 0; start < candidates.length; start += opts.batchSize) {
    const batch = candidates.slice(start, start + opts.batchSize);
    const batchResults = await runWithConcurrency(batch, opts.concurrency, async (doc) => {
      if (doc.storageProvider === "cloudinary" && doc.publicId && doc.secureUrl) {
        report.counts.skipped++;
        return { id: doc.id, status: "skipped", reason: "already_cloudinary" };
      }

      const buffer = extractBuffer(doc.data);
      if (!buffer || buffer.length === 0) {
        report.counts.unverified++;
        return {
          id: doc.id,
          status: "unverified",
          reason: "missing_source_bytes",
          retryable: false,
        };
      }

      const folderKey = inferFolderKey(doc);
      const mimeType = String(doc.mimeType || "application/octet-stream").toLowerCase();
      const visibility = folderKey === "documents" ? "private" : "public";
      report.counts.eligible++;

      if (dryRun) {
        return {
          id: doc.id,
          status: "eligible_dry_run",
          folderKey,
          mimeType,
          bytes: buffer.length,
          visibility,
        };
      }

      try {
        // Upload to deterministic publicId (prevents duplicates on retries)
        const uploaded = await uploadBufferToCloudinary({
          buffer,
          fileId: doc.id,
          mimeType,
          folderKey,
          visibility,
        });

        // Verify uploaded asset exists before updating MongoDB metadata
        const verified = await getCloudinaryAssetMetadata({
          publicId: uploaded.publicId,
          resourceType: uploaded.resourceType,
          deliveryType: uploaded.deliveryType,
        });

        if (!verified?.secureUrl) {
          report.counts.unverified++;
          return {
            id: doc.id,
            status: "unverified",
            reason: "post_upload_verification_failed",
            publicId: uploaded.publicId,
            retryable: true,
          };
        }

        const now = new Date().toISOString();
        // Preserve id, url, originalName, and original `data` bytes for rollback safety!
        await db.collection("files").updateOne(
          { id: doc.id },
          {
            $set: {
              storageProvider: "cloudinary",
              publicId: verified.publicId,
              secureUrl: verified.secureUrl,
              resourceType: verified.resourceType,
              deliveryType: verified.deliveryType,
              format: verified.format || uploaded.format || "",
              bytes: verified.bytes || buffer.length,
              size: verified.bytes || buffer.length,
              width: verified.width,
              height: verified.height,
              folder: verified.folder || uploaded.folder,
              visibility: uploaded.visibility,
              migratedAt: now,
              updatedAt: now,
              rollback: {
                previousProvider: doc.storageProvider || "mongodb",
                preservedLegacyData: true,
                recordedAt: now,
              },
            },
          }
        );

        report.counts.migrated++;
        return {
          id: doc.id,
          status: "migrated",
          publicId: verified.publicId,
          resourceType: verified.resourceType,
          bytes: verified.bytes,
          rollbackAvailable: true,
        };
      } catch (err) {
        report.counts.failed++;
        return {
          id: doc.id,
          status: "failed",
          error: err?.code || err?.message || "Unknown migration error",
          retryable: true,
        };
      }
    });

    report.files.push(...batchResults);
  }

  report.finishedAt = new Date().toISOString();
  const output = JSON.stringify(report, null, 2);

  if (opts.reportPath) {
    const resolved = path.resolve(opts.reportPath);
    fs.writeFileSync(resolved, output, "utf8");
  }

  console.log(output);
  await closeDb();
}

migrate().catch(async (err) => {
  console.error("[MIGRATION] Aborted:", err?.message || err);
  await closeDb().catch(() => {});
  process.exit(1);
});
