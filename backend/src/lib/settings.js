import { config } from "../config/env.js";
import { getDb } from "./mongodb.js";

export async function getPlatformSettings() {
  const db = await getDb();
  const doc = await db
    .collection("platform_settings")
    .findOne({ id: "commission_config" }, { projection: { _id: 0 } });

  if (!doc) {
    return {
      ...config.defaultPlatformSettings,
      updatedBy: null,
      updatedAt: null,
    };
  }
  return doc;
}
