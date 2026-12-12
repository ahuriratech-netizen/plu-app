import { Router } from "express";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { requirePermission } from "../middleware/permissions.js";

const router = Router();

router.get("/", requireAuth, async (_req, res) => {
  const policies = await prisma.retentionPolicy.findMany();
  res.json({ policies });
});

router.post("/", requireAuth, requirePermission("system:config"), async (req, res) => {
  const model = req.body?.model || req.body?.targetModel;
  const retentionDays = Number(req.body?.retentionDays);
  if (!model || !Number.isInteger(retentionDays) || retentionDays <= 0) {
    return res.status(400).json({ error: "model and a positive integer retentionDays are required" });
  }
  const policy = await prisma.retentionPolicy.create({ data: { model: String(model), retentionDays } });
  res.status(201).json({ ok: true, policy });
});

router.delete("/:id", requireAuth, requirePermission("system:config"), async (req, res) => {
  try {
    await prisma.retentionPolicy.delete({ where: { id: req.params.id } });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Policy not found" });
    throw err;
  }
  res.json({ ok: true });
});

export default router;
