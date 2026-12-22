import dotenv from "dotenv";

dotenv.config();

const rawMongoUri = (process.env.MONGODB_URI || "")
  .trim()
  .replace(/^MONGODB_URI\s*=\s*/i, "")
  .replace(/^['"]|['"]$/g, "")
  .trim();

if (!rawMongoUri) {
  throw new Error("MONGODB_URI environment variable must be set in backend/.env.");
}

export const MONGODB_URI = rawMongoUri;
export const DB_NAME = "decoration";

