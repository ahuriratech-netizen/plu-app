import { Router } from "express";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", async (_req, res) => {
  const polls = await prisma.poll.findMany({ where: { active: true }, include: { options: true } });
  res.json({ polls });
});

router.post("/:id/vote", requireAuth, async (req, res) => {
  const { optionId } = req.body || {};
  if (!optionId) return res.status(400).json({ error: "optionId is required" });
  const option = await prisma.pollOption.findUnique({ where: { id: String(optionId) }, include: { poll: true } });
  if (!option || option.pollId !== req.params.id) return res.status(404).json({ error: "Poll option not found" });
  if (!option.poll.active) return res.status(400).json({ error: "This poll is closed" });
  try {
    await prisma.pollVote.create({ data: { pollId: req.params.id, optionId: option.id, voterId: req.member.id } });
  } catch (err) {
    if (err.code === "P2002") return res.status(409).json({ error: "You have already voted in this poll" });
    throw err;
  }
  res.json({ ok: true });
});

export default router;
