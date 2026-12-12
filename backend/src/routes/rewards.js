import { Router } from "express";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", requireAuth, async (_req, res) => {
  const rewards = await prisma.reward.findMany({ where: { active: true }, orderBy: { pointsCost: "asc" } });
  res.json({ rewards });
});

// Redemption is not implemented yet: report that honestly instead of a fake success.
router.post("/redeem/:id", requireAuth, async (_req, res) => {
  res.status(501).json({ error: "Reward redemption is not available yet" });
});

export default router;
