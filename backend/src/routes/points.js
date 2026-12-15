import express from "express";
import prisma from "../lib/prisma.js";
import { requireAuth, requireCapability } from "../middleware/auth.js";
import { awardPoints, getMemberRank } from "../lib/points.js";

const router = express.Router();

// Get points leaderboard
// Members only, and without PC numbers (use /api/leaderboard for the full board).
router.get("/leaderboard", requireAuth, async (req, res, next) => {
  try {
    const top = await prisma.member.findMany({
      where: { status: "ACTIVE" },
      orderBy: { points: "desc" },
      take: 20,
      select: { name: true, points: true, region: true },
    });
    res.json({ leaderboard: top.map(t => ({ ...t, name: String(t.name || "").split(/\s+/)[0] || "PLU member" })) });
  } catch (err) {
    next(err);
  }
});

// Get current user's points
router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const r = await getMemberRank(req.member.id);
    res.json({ points: r?.points ?? 0, rank: r?.rank ?? null, total: r?.total ?? null });
  } catch (err) {
    next(err);
  }
});

// Award points (admin only)
router.post("/award", requireAuth, requireCapability("isAdmin"), async (req, res, next) => {
  try {
    const { pcNumber, reason } = req.body;
    const points = Number(req.body.points);
    if (!pcNumber || !Number.isInteger(points) || points === 0) {
      return res.status(400).json({ error: "pcNumber and a non-zero integer points value are required" });
    }
    const target = await prisma.member.findUnique({ where: { pcNumber }, select: { id: true } });
    if (!target) return res.status(404).json({ error: "Member not found" });
    const updated = await awardPoints(target.id, points, reason || "Manual award", { awardedBy: req.member.pcNumber });
    if (!updated) return res.status(500).json({ error: "Could not award points" });
    res.json({ success: true, member: { pcNumber, points: updated.points } });
  } catch (err) {
    next(err);
  }
});

// Analytics for points
router.get("/analytics", requireAuth, requireCapability("isAdmin"), async (req, res, next) => {
  try {
    const totalAwarded = await prisma.pointTransaction.aggregate({
      _sum: { points: true },
    });
    res.json({ totalAwarded: totalAwarded._sum.points || 0 });
  } catch (err) {
    next(err);
  }
});

export default router;
