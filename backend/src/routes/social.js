import { Router } from "express";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", async (_req, res) => {
  const posts = await prisma.socialPost.findMany({ take: 20, orderBy: { createdAt: "desc" } });
  res.json({ posts });
});

router.post("/", requireAuth, async (req, res) => {
  const content = typeof req.body?.content === "string" ? req.body.content.trim() : "";
  if (!content) return res.status(400).json({ error: "content is required" });
  if (content.length > 2000) return res.status(400).json({ error: "content is too long (max 2000)" });
  const p = await prisma.socialPost.create({ data: { content, authorId: req.member.id } });
  res.status(201).json({ ok: true, post: p });
});

export default router;
