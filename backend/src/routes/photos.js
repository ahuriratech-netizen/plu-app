import { Router } from "express";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { requirePermission } from "../middleware/permissions.js";

const router = Router();

router.get("/", requireAuth, requirePermission("review:read"), async (_req, res) => {
  const pending = await prisma.member.findMany({
    where: { photoPath: { not: null }, photoStatus: "PENDING" },
    select: { id: true, name: true, pcNumber: true, photoPath: true, createdAt: true },
    take: 100, orderBy: { createdAt: "desc" },
  });
  res.json({ pending, count: pending.length });
});

router.post("/:id/approve", requireAuth, requirePermission("review:decide"), async (req, res) => {
  try {
    const m = await prisma.member.update({
      where: { id: req.params.id },
      data: { photoStatus: "APPROVED", photoRejectionReason: null },
    });
    res.json({ ok: true, member: { id: m.id, photoStatus: m.photoStatus } });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Member not found" });
    throw err;
  }
});

router.post("/:id/reject", requireAuth, requirePermission("review:decide"), async (req, res) => {
  try {
    const m = await prisma.member.update({
      where: { id: req.params.id },
      data: { photoStatus: "REJECTED", photoRejectionReason: req.body?.reason ? String(req.body.reason).slice(0, 500) : null },
    });
    res.json({ ok: true, member: { id: m.id, photoStatus: m.photoStatus } });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Member not found" });
    throw err;
  }
});

export default router;
