import { Router } from "express";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", async (_req, res) => {
  const stories = await prisma.story.findMany({ take: 20, orderBy: { createdAt: "desc" } });
  res.json({ stories });
});

router.post("/", requireAuth, async (req, res) => {
  const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
  const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
  if (!title || !body) return res.status(400).json({ error: "title and body are required" });
  if (title.length > 200 || body.length > 10000) return res.status(400).json({ error: "title or body is too long" });
  const s = await prisma.story.create({ data: { title, body, authorId: req.member.id } });
  res.status(201).json({ ok: true, story: s });
});

export default router;
