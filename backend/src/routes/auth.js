import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import prisma from "../lib/prisma.js";
import { awardPoints, processReferral, generateReferralCode, POINT_VALUES } from "../lib/points.js";
import { idempotent } from "../lib/idempotency.js";
import { writeAudit } from "../lib/audit.js";
import { sendEmail } from "../lib/mailer.js";
import { registerSchema, loginSchema } from "../validators/auth.js";
import { uploadPhoto } from "../middleware/photoUpload.js";
import { DISTRICT_REGION } from "../data/regions.js";
import { requireAuth } from "../middleware/auth.js";
import rateLimit from "express-rate-limit";

const authLimiter = rateLimit({
  windowMs: 60 * 1000, max: 10,
  standardHeaders: true, legacyHeaders: false,
  message: { error: "Too many attempts. Try again in a minute." },
});
const mfaLimiter = rateLimit({
  windowMs: 60 * 1000, max: 8,
  message: { error: "Too many MFA attempts. Try again in a minute." },
});

const router = Router();

function signToken(member, { rememberMe = false, jti } = {}) {
  const expiresIn = rememberMe ? "30d" : "2h";
  const token = jwt.sign(
    { sub: member.id, pc: member.pcNumber, jti },
    process.env.JWT_SECRET,
    { expiresIn }
  );
  return { token, expiresIn };
}
function shortMfaToken(memberId) {
  return jwt.sign({ sub: memberId, scope: "mfa" }, process.env.JWT_SECRET, { expiresIn: "5m" });
}
function deviceLabel(ua = "") {
  if (/iPhone|iPad/i.test(ua)) return "iOS device";
  if (/Android/i.test(ua))     return "Android device";
  if (/Windows/i.test(ua))     return "Windows PC";
  if (/Mac OS/i.test(ua))      return "Mac";
  if (/Linux/i.test(ua))       return "Linux";
  return "Unknown device";
}
function newJti() { return crypto.randomBytes(16).toString("hex"); }
function hashCode(code) { return crypto.createHash("sha256").update(code).digest("hex"); }

async function generatePcNumberSafe() {
  const r = await prisma.$queryRaw`
    SELECT MAX(CAST(SUBSTRING("pcNumber" FROM 4) AS INTEGER)) as max_pc
    FROM "Member" WHERE "pcNumber" LIKE 'PC-%';`;
  let next = 1000001;
  if (r[0] && r[0].max_pc) next = Number(r[0].max_pc) + 1;
  return "PC-" + next;
}

router.post("/register", idempotent, authLimiter, uploadPhoto, async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "ID photo is required. Please take a selfie or upload a clear face photo." });
    }
    const data = registerSchema.parse(req.body);
    if (data.phone && data.phone.trim() !== "") {
      const existing = await prisma.member.findUnique({ where: { phone: data.phone } });
      if (existing) return res.status(409).json({ error: "Phone number already registered" });
    }
    const pinHash = await bcrypt.hash(data.pin, Number(process.env.PIN_SALT_ROUNDS || 12));
    let member = null, attempts = 0;
    while (attempts < 5) {
      try {
        const pcNumber = await generatePcNumberSafe();
        member = await prisma.member.create({
          data: {
            pcNumber,
            phone: data.phone?.trim() || null,
            email: data.email || null,
            name: data.name,
            pathway: data.pathway || "UGANDA",
            isDiaspora: data.pathway === "DIASPORA",
            country: data.pathway === "DIASPORA" ? data.country : null,
            regionState: data.pathway === "DIASPORA" ? (data.regionState || null) : null,
            postalCode: data.pathway === "DIASPORA" ? (data.postalCode || null) : null,
            streetAddress: data.pathway === "DIASPORA" ? (data.streetAddress || null) : null,
            originDistrict: data.pathway === "DIASPORA" ? (data.originDistrict || null) : null,
            emergencyName: data.pathway === "DIASPORA" ? (data.emergencyName || null) : null,
            emergencyPhone: data.pathway === "DIASPORA" ? (data.emergencyPhone || null) : null,
            location: data.location || (data.pathway === "DIASPORA" ? "Diaspora" : "Unknown"),
            region: data.region || DISTRICT_REGION[data.location] || null,
            county: data.county || null,
            subCounty: data.subCounty || null,
            parish: data.parish || null,
            village: data.village || null,
            identityNumber: data.identityNumber?.toUpperCase() || null,
            photoPath: req.file ? "/uploads/photos/" + req.file.filename : null,
            photoStatus: "PENDING",
            age: data.age ? Number(data.age) : null,
            sex: data.sex || null,
            assistedBy: data.assistedBy || null,
            status: "TENTATIVE",
            role: "CADRE",
            pinHash,
          },
        });
        break;
      } catch (err) {
        if (err.code === "P2002" && err.meta?.target?.includes("pcNumber")) {
          attempts++;
          await new Promise(r => setTimeout(r, 50 + Math.random() * 50));
        } else throw err;
      }
    }
    if (!member) return res.status(500).json({ error: "Could not allocate a PC number." });
    await writeAudit({ action: "REGISTER", actorPc: member.pcNumber, targetPc: member.pcNumber, meta: { pathway: data.pathway } });
    const { token, expiresIn } = signToken(member, { rememberMe: false });
    // Generate referral code + award welcome points (once, at registration)
    try {
      const refCode = generateReferralCode(member.pcNumber);
      await prisma.member.update({ where: { id: member.id }, data: { referralCode: refCode } });
      member.referralCode = refCode;
      await awardPoints(member.id, POINT_VALUES.joined, "joined");
      if (req.body.referralCode) {
        await processReferral(req.body.referralCode, member.id);
      }
    } catch (err) { console.error("[register points]", err); }

    const { pinHash: _ph, resetToken: _rt, resetExpires: _re, totpSecret: _ts, ...safe } = member;
    res.status(201).json({ token, expiresIn, member: safe });
  } catch (err) { next(err); }
});

router.post("/login", authLimiter, async (req, res, next) => {
  try {
    const { identifier, pin, rememberMe } = loginSchema.parse(req.body);
    const member = await prisma.member.findFirst({
      where: { OR: [
        { phone: identifier },
        { email: identifier },
        { pcNumber: identifier.toUpperCase() }
      ]},
    });
    if (!member) return res.status(401).json({ error: "Phone, email, or PIN is incorrect." });
    const ok = await bcrypt.compare(pin, member.pinHash);
    if (!ok) return res.status(401).json({ error: "Phone, email, or PIN is incorrect." });

    if (member.mfaEnabled) {
      return res.json({ mfaRequired: true, mfaToken: shortMfaToken(member.id), methods: ["totp"] });
    }

    const jti = newJti();
    const { token, expiresIn } = signToken(member, { rememberMe, jti });
    await prisma.session.create({
      data: {
        memberId: member.id, jti,
        deviceLabel: deviceLabel(req.headers["user-agent"]),
        userAgent: (req.headers["user-agent"] || "").slice(0, 500),
        ipAddress: req.ip,
      },
    });
    await writeAudit({ action: "LOGIN", actorPc: member.pcNumber, targetPc: member.pcNumber, meta: { rememberMe: !!rememberMe } });
    // Backfill a referral code for members created before referrals existed.
    // (Welcome points and referral credit are awarded once, at registration — not on every login.)
    if (!member.referralCode) {
      try {
        const refCode = generateReferralCode(member.pcNumber);
        await prisma.member.update({ where: { id: member.id }, data: { referralCode: refCode } });
        member.referralCode = refCode;
      } catch (err) { console.error("[login referral code]", err); }
    }

    const { pinHash: _ph, resetToken: _rt, resetExpires: _re, totpSecret: _ts, ...safe } = member;
    res.json({ token, expiresIn, member: safe });
  } catch (err) { next(err); }
});

router.post("/mfa/verify", mfaLimiter, async (req, res, next) => {
  try {
    const { mfaToken, code, rememberMe } = req.body;
    if (!mfaToken || !code) return res.status(400).json({ error: "Missing code" });
    let payload;
    try { payload = jwt.verify(mfaToken, process.env.JWT_SECRET); }
    catch { return res.status(401).json({ error: "MFA session expired. Sign in again." }); }
    if (payload.scope !== "mfa") return res.status(401).json({ error: "Invalid MFA token" });

    const member = await prisma.member.findUnique({ where: { id: payload.sub } });
    if (!member || !member.mfaEnabled) return res.status(401).json({ error: "MFA not enabled" });

    const validTotp = authenticator.verify({ token: String(code), secret: member.totpSecret });
    let backupMatch = null;
    if (!validTotp) {
      const hash = hashCode(String(code));
      backupMatch = await prisma.backupCode.findFirst({
        where: { memberId: member.id, codeHash: hash, usedAt: null },
      });
      if (backupMatch) {
        await prisma.backupCode.update({ where: { id: backupMatch.id }, data: { usedAt: new Date() } });
      }
    }
    if (!validTotp && !backupMatch) {
      return res.status(401).json({ error: "Invalid or expired code." });
    }

    const jti = newJti();
    const { token, expiresIn } = signToken(member, { rememberMe: !!rememberMe, jti });
    await prisma.session.create({
      data: {
        memberId: member.id, jti,
        deviceLabel: deviceLabel(req.headers["user-agent"]),
        userAgent: (req.headers["user-agent"] || "").slice(0, 500),
        ipAddress: req.ip,
      },
    });
    await writeAudit({ action: "LOGIN_MFA", actorPc: member.pcNumber, targetPc: member.pcNumber, meta: { usedBackup: !!backupMatch } });
    // Backfill a referral code for members created before referrals existed.
    // (Welcome points and referral credit are awarded once, at registration — not on every login.)
    if (!member.referralCode) {
      try {
        const refCode = generateReferralCode(member.pcNumber);
        await prisma.member.update({ where: { id: member.id }, data: { referralCode: refCode } });
        member.referralCode = refCode;
      } catch (err) { console.error("[login referral code]", err); }
    }

    const { pinHash: _ph, resetToken: _rt, resetExpires: _re, totpSecret: _ts, ...safe } = member;
    res.json({ token, expiresIn, member: safe, usedBackup: !!backupMatch });
  } catch (err) { next(err); }
});

router.post("/mfa/setup", async (req, res, next) => {
  try {
    const { token } = req.body;
    let payload;
    try { payload = jwt.verify(token, process.env.JWT_SECRET); }
    catch { return res.status(401).json({ error: "Invalid session" }); }
    const member = await prisma.member.findUnique({ where: { id: payload.sub } });
    if (!member) return res.status(401).json({ error: "Invalid session" });
    const secret = authenticator.generateSecret();
    const otpauth = authenticator.keyuri(member.email || member.pcNumber, "PLU Mobi", secret);
    const qrDataUrl = await QRCode.toDataURL(otpauth);
    await prisma.member.update({ where: { id: member.id }, data: { totpSecret: secret } });
    res.json({ secret, qrDataUrl });
  } catch (err) { next(err); }
});

router.post("/mfa/enable", async (req, res, next) => {
  try {
    const { token, code } = req.body;
    let payload;
    try { payload = jwt.verify(token, process.env.JWT_SECRET); }
    catch { return res.status(401).json({ error: "Invalid session" }); }
    const member = await prisma.member.findUnique({ where: { id: payload.sub } });
    if (!member || !member.totpSecret) return res.status(400).json({ error: "Run setup first" });
    if (!authenticator.verify({ token: String(code), secret: member.totpSecret })) {
      return res.status(400).json({ error: "Code did not match. Try again." });
    }
    const plainCodes = [], hashedRows = [];
    for (let i = 0; i < 10; i++) {
      const c = crypto.randomBytes(4).toString("hex").toUpperCase();
      plainCodes.push(c);
      hashedRows.push({ memberId: member.id, codeHash: hashCode(c) });
    }
    await prisma.backupCode.createMany({ data: hashedRows });
    await prisma.member.update({ where: { id: member.id }, data: { mfaEnabled: true, mfaEnrolledAt: new Date() } });
    await writeAudit({ action: "MFA_ENABLED", actorPc: member.pcNumber, targetPc: member.pcNumber });
    res.json({ ok: true, backupCodes: plainCodes });
  } catch (err) { next(err); }
});

router.post("/mfa/disable", async (req, res, next) => {
  try {
    const { token, pin } = req.body;
    let payload;
    try { payload = jwt.verify(token, process.env.JWT_SECRET); }
    catch { return res.status(401).json({ error: "Invalid session" }); }
    const member = await prisma.member.findUnique({ where: { id: payload.sub } });
    if (!member) return res.status(401).json({ error: "Invalid session" });
    const ok = await bcrypt.compare(pin, member.pinHash);
    if (!ok) return res.status(401).json({ error: "PIN incorrect" });
    await prisma.backupCode.deleteMany({ where: { memberId: member.id } });
    await prisma.member.update({ where: { id: member.id }, data: { mfaEnabled: false, totpSecret: null, mfaEnrolledAt: null } });
    await writeAudit({ action: "MFA_DISABLED", actorPc: member.pcNumber, targetPc: member.pcNumber });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post("/forgot", authLimiter, async (req, res, next) => {
  try {
    const { identifier } = req.body;
    if (!identifier) return res.status(400).json({ error: "Identifier required" });
    const member = await prisma.member.findFirst({
      where: { OR: [{ phone: identifier }, { email: identifier }] },
    });
    if (!member) return res.json({ ok: true });
    const token = crypto.randomBytes(24).toString("hex");
    await prisma.member.update({
      where: { id: member.id },
      data: { resetToken: token, resetExpires: new Date(Date.now() + 30*60*1000) },
    });
    if (member.email) {
      await sendEmail({
        to: member.email,
        subject: "PLU Mobi - PIN reset",
        text: `Open the app and enter this code to reset your PIN:\n\n${token}\n\nExpires in 30 minutes.`,
      });
    }
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post("/reset", async (req, res, next) => {
  try {
    const { token, pin } = req.body;
    if (!token || !/^\d{6}$/.test(pin || "")) {
      return res.status(400).json({ error: "Token and 6-digit PIN required" });
    }
    const member = await prisma.member.findFirst({
      where: { resetToken: token, resetExpires: { gt: new Date() } },
    });
    if (!member) return res.status(400).json({ error: "Invalid or expired reset code" });
    const pinHash = await bcrypt.hash(pin, Number(process.env.PIN_SALT_ROUNDS || 12));
    await prisma.member.update({
      where: { id: member.id },
      data: { pinHash, resetToken: null, resetExpires: null },
    });
    await writeAudit({ action: "PIN_RESET", actorPc: member.pcNumber, targetPc: member.pcNumber });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// POST /api/auth/change-pin { currentPin, newPin } - signed-in member changes their PIN.
// A wrong current PIN returns 400 (not 401) so the app does not treat it as an expired session.
router.post("/change-pin", authLimiter, requireAuth, async (req, res, next) => {
  try {
    const { currentPin, newPin } = req.body || {};
    if (!/^\d{6}$/.test(String(currentPin || "")) || !/^\d{6}$/.test(String(newPin || ""))) {
      return res.status(400).json({ error: "Both PINs must be exactly 6 digits." });
    }
    if (currentPin === newPin) return res.status(400).json({ error: "The new PIN must be different from the current PIN." });
    const member = await prisma.member.findUnique({ where: { id: req.member.id } });
    if (!member || !(await bcrypt.compare(String(currentPin), member.pinHash))) {
      return res.status(400).json({ error: "Your current PIN is incorrect." });
    }
    const pinHash = await bcrypt.hash(String(newPin), Number(process.env.PIN_SALT_ROUNDS || 12));
    await prisma.member.update({ where: { id: member.id }, data: { pinHash } });
    await writeAudit({ action: "PIN_CHANGED", actorPc: member.pcNumber, targetPc: member.pcNumber, meta: {} });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.get("/sessions", async (req, res, next) => {
  try {
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    let payload;
    try { payload = jwt.verify(token, process.env.JWT_SECRET); }
    catch { return res.status(401).json({ error: "Not authenticated" }); }
    const sessions = await prisma.session.findMany({
      where: { memberId: payload.sub, revokedAt: null },
      orderBy: { lastSeenAt: "desc" },
      select: { id: true, deviceLabel: true, ipAddress: true, lastSeenAt: true, createdAt: true, jti: true },
    });
    res.json({ sessions: sessions.map(s => ({ ...s, isCurrent: s.jti === payload.jti })) });
  } catch (err) { next(err); }
});

router.delete("/sessions/:id", async (req, res, next) => {
  try {
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    let payload;
    try { payload = jwt.verify(token, process.env.JWT_SECRET); }
    catch { return res.status(401).json({ error: "Not authenticated" }); }
    const s = await prisma.session.findUnique({ where: { id: req.params.id } });
    if (!s || s.memberId !== payload.sub) return res.status(404).json({ error: "Not found" });
    await prisma.session.update({ where: { id: s.id }, data: { revokedAt: new Date() } });
    await writeAudit({ action: "SESSION_REVOKED", actorPc: payload.pc, meta: { sessionId: s.id } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.delete("/sessions", async (req, res, next) => {
  try {
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    let payload;
    try { payload = jwt.verify(token, process.env.JWT_SECRET); }
    catch { return res.status(401).json({ error: "Not authenticated" }); }
    await prisma.session.updateMany({
      where: { memberId: payload.sub, revokedAt: null, jti: { not: payload.jti } },
      data: { revokedAt: new Date() },
    });
    await writeAudit({ action: "ALL_SESSIONS_REVOKED", actorPc: payload.pc });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
