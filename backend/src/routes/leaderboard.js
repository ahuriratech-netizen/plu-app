import { Router } from "express";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { getLeaderboard, getMemberRank } from "../lib/points.js";

/**
 * GET /api/leaderboard?period=all|monthly|weekly&level=national|region|district
 * Members only. To protect privacy it shows first name + last initial and the
 * district, never PC numbers, phone numbers or full names.
 */
const router = Router();

const shortName = (name) => {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "PLU member";
  return parts.length === 1 ? parts[0] : parts[0] + " " + parts[parts.length - 1][0] + ".";
};

router.get("/", requireAuth, async (req, res, next) => {
  try {
    const period = ["all", "monthly", "weekly"].includes(req.query.period) ? req.query.period : "all";
    const level = ["national", "region", "district"].includes(req.query.level) ? req.query.level : "national";
    const m = req.member;
    const filter = level === "region" ? m.region : level === "district" ? m.location : null;
    if (level !== "national" && !filter) return res.json({ period, level, area: null, leaders: [], me: null });

    const rows = await getLeaderboard({ period, level, filter, limit: 50 });
    // Weekly/monthly lists come from point history; apply the area filter here.
    const scoped = period === "all" || level === "national" ? rows
      : rows.filter(r => (level === "region" ? r.region === filter : r.location === filter)).map((r, i) => ({ ...r, rank: i + 1 }));

    const leaders = scoped.map(r => ({
      rank: r.rank, name: shortName(r.name), district: r.location || null, region: r.region || null,
      points: r.points, isMe: r.pcNumber === m.pcNumber,
    }));
    const mine = leaders.find(l => l.isMe);
    let me = mine ? { rank: mine.rank, points: mine.points } : null;
    if (!me && period === "all" && level === "national") {
      const r = await getMemberRank(m.id);
      if (r) me = { rank: r.rank, points: r.points };
    }
    res.json({ period, level, area: filter, leaders, me });
  } catch (err) { next(err); }
});

// Count of members per district with the most points: a district-vs-district race.
router.get("/districts", requireAuth, async (_req, res, next) => {
  try {
    const rows = await prisma.member.groupBy({
      by: ["location"], where: { status: "ACTIVE", location: { not: null } },
      _sum: { points: true }, _count: { _all: true },
      orderBy: { _sum: { points: "desc" } }, take: 15,
    });
    res.json({ districts: rows.map((r, i) => ({ rank: i + 1, district: r.location, points: r._sum.points || 0, members: r._count._all })) });
  } catch (err) { next(err); }
});

export default router;
