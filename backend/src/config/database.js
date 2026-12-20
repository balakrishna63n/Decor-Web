import dotenv from "dotenv";

dotenv.config();

if (!process.env.MONGODB_URI) {
  throw new Error("MONGODB_URI environment variable must be set in backend/.env.");
}

export const MONGODB_URI = process.env.MONGODB_URI;
export const DB_NAME = "decoration";
export const DB_NAME = "decoration";

