import prisma from "../lib/prisma.js";
import { awardPoints, POINT_VALUES } from "../lib/points.js";

// Backfill the one-time "joined" welcome bonus for active members who never got it
// (e.g. members created before gamification existed, or by seed/bulk import).
// Idempotent: a member with a "joined" PointTransaction is never awarded again.
export async function pointsWorker() {
  try {
    const pending = await prisma.member.findMany({
      where: { status: "ACTIVE", pointHistory: { none: { reason: "joined" } } },
      select: { id: true },
      take: 100,
    });
    for (const m of pending) {
      await awardPoints(m.id, POINT_VALUES.joined, "joined", { source: "backfill" });
    }
    if (pending.length) console.log(`[pointsWorker] awarded welcome bonus to ${pending.length} members`);
  } catch (e) { console.error("[pointsWorker]", e.message); }
}

export function startPointsWorker() {
  pointsWorker();
  const t = setInterval(pointsWorker, 10 * 60 * 1000);
  t.unref?.();
}
