import { Router } from "express";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { generateReferralCode } from "../lib/points.js";

const router = Router();

// The member's real referral code (the one processReferral() looks up at registration)
router.get("/my-code", requireAuth, async (req, res) => {
  let code = req.member.referralCode;
  if (!code) {
    code = generateReferralCode(req.member.pcNumber);
    await prisma.member.update({ where: { id: req.member.id }, data: { referralCode: code } });
  }
  const referred = await prisma.member.count({ where: { referredById: req.member.id } });
  res.json({ code, referred });
});

export default router;
