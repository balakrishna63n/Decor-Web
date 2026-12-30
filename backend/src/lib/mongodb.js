import { MongoClient } from "mongodb";
import { DB_NAME, MONGODB_URI } from "../config/database.js";

let clientPromise = null;
let activeClient = null;

export async function getDb() {
  if (!clientPromise) {
    const client = new MongoClient(MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    clientPromise = client
      .connect()
      .then((connected) => {
        activeClient = connected;
        return connected;
      })
      .catch((err) => {
        clientPromise = null;
        activeClient = null;
        throw err;
      });
  }
  const client = await clientPromise;
  return client.db(DB_NAME);
}

export async function closeDb() {
  if (activeClient) {
    await activeClient.close();
    activeClient = null;
    clientPromise = null;
  }
}

export async function ensureIndexes() {
  const db = await getDb();
  await Promise.all([
    db.collection("admins").createIndex({ email: 1 }, { unique: true }),
    db.collection("customers").createIndex({ email: 1 }, { unique: true }),
    db.collection("decorators").createIndex({ email: 1 }, { unique: true }),
    db.collection("decorators").createIndex({ status: 1, city: 1 }),
    db.collection("bookings").createIndex({ id: 1 }, { unique: true }),
    db.collection("bookings").createIndex({ decoratorId: 1, eventDate: 1 }),
    db.collection("bookings").createIndex({ customerId: 1 }),
    db.collection("rfqs").createIndex({ id: 1 }, { unique: true }),
    db.collection("rfq_assignments").createIndex({ rfqId: 1, decoratorId: 1 }, { unique: true }),
    db.collection("slot_locks").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("slot_counters").createIndex({ decoratorId: 1, eventDate: 1 }, { unique: true }),
    db.collection("files").createIndex({ id: 1 }, { unique: true }),
    db.collection("files").createIndex({ storageProvider: 1, createdAt: -1 }),
    db.collection("files").createIndex({ publicId: 1 }, { sparse: true }),
    db.collection("banners").createIndex({ id: 1 }, { unique: true }),
    db.collection("banners").createIndex({ active: 1, displayOrder: 1 }),
  ]);
}
