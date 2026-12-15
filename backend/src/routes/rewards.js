import { Router } from "express";
import prisma from "../lib/prisma.js";
import { requireAuth, requireCapability } from "../middleware/auth.js";
import { writeAudit } from "../lib/audit.js";

/**
 * Prizes members can claim with their points (set up by PLU admins).
 * Claiming spends the points (a negative point entry, reason "reward_redeemed")
 * and creates a request that PLU staff fulfil.
 */
const router = Router();

router.get("/", requireAuth, async (_req, res, next) => {
  try {
    const rewards = await prisma.reward.findMany({ where: { active: true }, orderBy: { pointsCost: "asc" } });
    res.json({ rewards });
  } catch (err) { next(err); }
});

router.post("/redeem/:id", requireAuth, async (req, res, next) => {
  try {
    const reward = await prisma.reward.findUnique({ where: { id: String(req.params.id) } });
    if (!reward || !reward.active) return res.status(404).json({ error: "This prize is not available." });
    const result = await prisma.$transaction(async (tx) => {
      // Only spend when the balance is enough (checked and changed in one step).
      const spent = await tx.member.updateMany({
        where: { id: req.member.id, points: { gte: reward.pointsCost } },
        data: { points: { decrement: reward.pointsCost } },
      });
      if (spent.count === 0) return null;
      await tx.pointTransaction.create({
        data: { memberId: req.member.id, points: -reward.pointsCost, reason: "reward_redeemed", meta: { rewardId: reward.id, rewardName: reward.name, status: "REQUESTED" } },
      });
      return tx.member.findUnique({ where: { id: req.member.id }, select: { points: true } });
    });
    if (!result) return res.status(400).json({ error: "You do not have enough points for this prize yet." });
    await writeAudit({ action: "REWARD_REDEEMED", actorPc: req.member.pcNumber, meta: { rewardId: reward.id } });
    res.json({ ok: true, points: result.points, message: "Prize claimed. PLU staff will contact you to deliver it." });
  } catch (err) { next(err); }
});

// Admin: create a prize.
router.post("/", requireAuth, requireCapability("isAdmin"), async (req, res, next) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim().slice(0, 120) : "";
    const pointsCost = Number(req.body?.pointsCost);
    const description = typeof req.body?.description === "string" ? req.body.description.trim().slice(0, 500) : null;
    if (!name || !Number.isInteger(pointsCost) || pointsCost < 1) return res.status(400).json({ error: "Name and a whole-number points cost are required." });
    const reward = await prisma.reward.create({ data: { name, pointsCost, description } });
    res.status(201).json({ reward });
  } catch (err) { next(err); }
});

// Admin: list prize claims to fulfil.
router.get("/redemptions", requireAuth, requireCapability("isAdmin"), async (_req, res, next) => {
  try {
    const rows = await prisma.pointTransaction.findMany({
      where: { reason: "reward_redeemed" }, orderBy: { createdAt: "desc" }, take: 100,
      select: { id: true, points: true, meta: true, createdAt: true, member: { select: { name: true, pcNumber: true, phone: true, location: true } } },
    });
    res.json({ redemptions: rows });
  } catch (err) { next(err); }
});

export default router;
