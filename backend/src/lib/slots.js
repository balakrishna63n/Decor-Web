// BUG-11: Portable single-document atomic slot reservation counter
// Works atomically on both standalone MongoDB and replica-set deployments (Atlas) without requiring multi-doc transactions.

async function countCurrentUsage(db, decoratorId, eventDate) {
  const now = new Date();
  const [bookingsCount, activeLocksCount] = await Promise.all([
    db.collection("bookings").countDocuments({
      decoratorId,
      $or: [{ eventDate }, { date: eventDate }],
      status: { $nin: ["Cancelled", "Rejected"] },
    }),
    db.collection("slot_locks").countDocuments({
      decoratorId,
      eventDate,
      expiresAt: { $gt: now },
    }),
  ]);
  return { bookingsCount, activeLocksCount, total: bookingsCount + activeLocksCount };
}

export async function pruneExpiredLocksForSlot(db, decoratorId, eventDate) {
  const now = new Date();
  const expired = await db
    .collection("slot_locks")
    .deleteMany({ decoratorId, eventDate, expiresAt: { $lte: now } });

  if (expired.deletedCount > 0) {
    const usage = await countCurrentUsage(db, decoratorId, eventDate);
    await db.collection("slot_counters").updateOne(
      { decoratorId, eventDate },
      { $set: { activeCount: usage.total, updatedAt: now } }
    );
  }
}

export async function ensureSlotCounter(db, decoratorId, eventDate) {
  const existing = await db.collection("slot_counters").findOne({ decoratorId, eventDate });
  if (existing) return existing;

  const usage = await countCurrentUsage(db, decoratorId, eventDate);
  const now = new Date();
  try {
    await db.collection("slot_counters").updateOne(
      { decoratorId, eventDate },
      {
        $setOnInsert: {
          decoratorId,
          eventDate,
          activeCount: usage.total,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
  } catch (err) {
    // Concurrent seeding race is harmless — document already exists
    if (err?.code !== 11000) throw err;
  }
  return db.collection("slot_counters").findOne({ decoratorId, eventDate });
}

export async function reserveSlotAtomically(db, decoratorId, eventDate, maxEventsPerDay) {
  await pruneExpiredLocksForSlot(db, decoratorId, eventDate);
  await ensureSlotCounter(db, decoratorId, eventDate);

  const now = new Date();
  const updated = await db.collection("slot_counters").findOneAndUpdate(
    { decoratorId, eventDate, activeCount: { $lt: maxEventsPerDay } },
    { $inc: { activeCount: 1 }, $set: { updatedAt: now } },
    { returnDocument: "after" }
  );

  if (!updated) {
    return { reserved: false, remainingSlots: 0 };
  }
  return {
    reserved: true,
    activeCount: updated.activeCount,
    remainingSlots: Math.max(0, maxEventsPerDay - updated.activeCount),
  };
}

export async function releaseSlotReservation(db, decoratorId, eventDate) {
  await db.collection("slot_counters").updateOne(
    { decoratorId, eventDate, activeCount: { $gt: 0 } },
    { $inc: { activeCount: -1 }, $set: { updatedAt: new Date() } }
  );
}
