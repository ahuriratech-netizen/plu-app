import express from "express";
import prisma from "../lib/prisma.js";
import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

// Get points leaderboard
router.get("/leaderboard", async (req, res, next) => {
  try {
    const top = await prisma.member.findMany({
      orderBy: { points: "desc" },
      take: 20,
      select: { id: true, name: true, pcNumber: true, points: true, region: true },
    });
    res.json({ leaderboard: top });
  } catch (err) {
    next(err);
  }
});

// Get current user's points
router.get("/me", authMiddleware, async (req, res, next) => {
  try {
    const member = await prisma.member.findUnique({
      where: { id: req.member.id },
      select: { points: true, rank: true },
    });
    res.json(member || { points: 0, rank: null });
  } catch (err) {
    next(err);
  }
});

// Award points (admin only)
router.post("/award", authMiddleware, async (req, res, next) => {
  try {
    const { pcNumber, points, reason } = req.body;
    if (!pcNumber || !points) {
      return res.status(400).json({ error: "pcNumber and points are required" });
    }
    const member = await prisma.member.update({
      where: { pcNumber },
      data: { points: { increment: points } },
    });
    await prisma.pointTransaction.create({
      data: {
        memberId: member.id,
        points,
        reason: reason || "Manual award",
        awardedBy: req.member.id,
      },
    });
    res.json({ success: true, member: { pcNumber: member.pcNumber, points: member.points } });
  } catch (err) {
    next(err);
  }
});

// Analytics for points
router.get("/analytics", authMiddleware, async (req, res, next) => {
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
