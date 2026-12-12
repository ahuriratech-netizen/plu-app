import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import prisma from "../lib/prisma.js";
const router = Router();

// Register a passkey (simplified — real impl needs @simplewebauthn/server)
router.post("/register", requireAuth, async (req, res) => {
  try {
    const { credentialId, publicKey } = req.body;
    if (!credentialId) return res.status(400).json({ error: "credentialId required" });
    const credential = await prisma.passkeyCredential.create({
      data: {
        memberId: req.member.id,
        credentialId,
        publicKey: publicKey || "",
      },
    });
    res.json({ ok: true, credential: { id: credential.id } });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

// List my passkeys
router.get("/", requireAuth, async (req, res) => {
  const creds = await prisma.passkeyCredential.findMany({ where: { memberId: req.member.id } });
  res.json({ credentials: creds });
});

// Login (simplified — verify signature against stored publicKey)
router.post("/login", async (req, res) => {
  const { credentialId } = req.body;
  const cred = await prisma.passkeyCredential.findUnique({ where: { credentialId } });
  if (!cred) return res.status(404).json({ error: "Credential not found" });
  res.json({ ok: true, note: "Verify signature with @simplewebauthn/server for production" });
});

export default router;