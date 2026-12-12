import { endorseLimiter } from "../lib/rate-limits.js";
import { Router } from "express";
import crypto from "node:crypto";
import prisma from "../lib/prisma.js";
import { writeAudit } from "../lib/audit.js";
import {
 AGE_GROUPS,
 GENDERS,
 DISTRICTS,
 ENDORSEMENT_SOURCES,
 NIN_REGEX,
 MESSAGE_MAX_LENGTH,
 NAME_MAX_LENGTH,
} from "../data/locations.js";
import { parsePage, buildMeta } from "../lib/paginate.js";
import { requireAuth, requireCapability } from "../middleware/auth.js";

const router = Router();


// Full endorsement records contain personal data — admins only.
router.get("/", requireAuth, requireCapability("isAdmin"), async function(req, res, next) {
 try {
 const { page, limit, skip } = parsePage(req, 50);
 const total = await prisma.endorsement.count();
 const endorsements = await prisma.endorsement.findMany({
 orderBy: { createdAt: "desc" },
 skip, take: limit,
 });
 res.json({ endorsements, meta: { total, page, limit } });
 } catch (err) { next(err); }
});
// ---------------------------------------------------------------------------
// Endorsement handler shared API for website and mobile (directive 5.6)
//
// POST /api/endorsements
// body: {
// firstName, lastName, gender?, nin, ageGroup, district,
// message?, consentGiven, consentPublish?, source, website? (honeypot)
// }
// headers: optional Idempotency-Key
//
// Response: { ok: true, submissionId } (201)
// Errors: { error: "..." } (400 / 409 / 500)
//
// Rules (spec-locked from live plu.org.ug form):
// - NIN regex: /^[A-Z][MF][A-Z0-9]{12}$/ (14 chars, second is M or F)
// - NIN is hashed with HMAC-SHA256 before storage raw NIN never persisted
// - consentGiven MUST be true (declaration checkbox)
// - consentPublish is optional, defaults false
// - gender optional: "female" | "male" | null
// - ageGroup required: one of AGE_GROUPS
// - district required: one of DISTRICTS
// - website honeypot: if non-empty, silently accept but do not persist
// - duplicate NIN (same hash) 409, no second write
// - idempotency via submissionId unique constraint
// ---------------------------------------------------------------------------

const NIN_SECRET = process.env.NIN_HASH_SECRET || "";

function hashNin(nin) {
 return crypto.createHmac("sha256", NIN_SECRET).update(nin.toUpperCase()).digest("hex");
}

function validate(body) {
 const errors = [];
 const b = body || {};

 if (!b.firstName || typeof b.firstName!== "string" || b.firstName.trim().length < 2) {
 errors.push({ field: "firstName", message: "First name is required" });
 } else if (b.firstName.trim().length > NAME_MAX_LENGTH) {
 errors.push({ field: "firstName", message: `First name exceeds ${NAME_MAX_LENGTH} chars` });
 }

 if (!b.lastName || typeof b.lastName!== "string" || b.lastName.trim().length < 2) {
 errors.push({ field: "lastName", message: "Surname is required" });
 } else if (b.lastName.trim().length > NAME_MAX_LENGTH) {
 errors.push({ field: "lastName", message: `Surname exceeds ${NAME_MAX_LENGTH} chars` });
 }

 if (b.gender!== undefined && b.gender!== null && b.gender!== "") {
 if (!GENDERS.includes(b.gender)) {
 errors.push({ field: "gender", message: `Gender must be one of: ${GENDERS.join(", ")}` });
 }
 }

 if (!b.nin || typeof b.nin!== "string") {
 errors.push({ field: "nin", message: "National ID number is required" });
 } else {
 const upper = b.nin.trim().toUpperCase();
 if (!NIN_REGEX.test(upper)) {
 errors.push({ field: "nin", message: "Enter your National ID number exactly as it appears on your card." });
 }
 }

 if (!b.ageGroup ||!AGE_GROUPS.includes(b.ageGroup)) {
 errors.push({ field: "ageGroup", message: `Age group must be one of: ${AGE_GROUPS.join(", ")}` });
 }

 if (!b.district ||!DISTRICTS.includes(b.district)) {
 errors.push({ field: "district", message: "District must be a valid Uganda district" });
 }

 if (b.message!== undefined && b.message!== null && b.message!== "") {
 if (typeof b.message!== "string") {
 errors.push({ field: "message", message: "Message must be text" });
 } else if (b.message.length > MESSAGE_MAX_LENGTH) {
 errors.push({ field: "message", message: `Message exceeds ${MESSAGE_MAX_LENGTH} chars` });
 }
 }

 if (b.consentGiven!== true) {
 errors.push({ field: "consentGiven", message: "You must confirm the declaration" });
 }

 if (!b.source ||!ENDORSEMENT_SOURCES.includes(b.source)) {
 errors.push({ field: "source", message: `Source must be one of: ${ENDORSEMENT_SOURCES.join(", ")}` });
 }

 return errors;
}

router.post("/", endorseLimiter, async (req, res, next) => {
 try {
 // 1. Honeypot silent accept, no persistence
 if (req.body && typeof req.body.website === "string" && req.body.website.trim()!== "") {
 return res.status(201).json({ ok: true, submissionId: "hp-" + crypto.randomUUID() });
 }

 // 2. Validate
 const errors = validate(req.body);
 if (errors.length > 0) {
 return res.status(400).json({ error: "Validation failed", details: errors });
 }

 // 3. Normalise
 const b = req.body;
 const ninUpper = b.nin.trim().toUpperCase();
 const ninHash = hashNin(ninUpper);
 const submissionId = (req.headers["idempotency-key"] || crypto.randomUUID()).toString();

 // 4. Idempotency if submissionId already exists, return success
 const existing = await prisma.endorsement.findUnique({ where: { submissionId } });
 if (existing) {
 return res.status(201).json({ ok: true, submissionId: existing.submissionId, idempotent: true });
 }

 // 5. Duplicate NIN check (clear error before unique constraint fires)
 const dupNin = await prisma.endorsement.findUnique({ where: { ninHash } });
 if (dupNin) {
 return res.status(409).json({
 error: "This National ID has already been used for an endorsement.",
 code: "DUPLICATE_NIN",
 });
 }

 // 6. Write
 const created = await prisma.endorsement.create({
 data: {
 memberId: b.memberId || null,
 firstName: b.firstName.trim(),
 lastName: b.lastName.trim(),
 gender: b.gender || null,
 ageGroup: b.ageGroup,
 ninHash,
 district: b.district,
 region: b.region || null,
 message: b.message? b.message.trim(): null,
 consentGiven: true,
 consentPublish: b.consentPublish === true,
 source: b.source,
 submissionId,
 legacyId: b.legacyId || null,
 assistedBy: b.assistedBy || null,
 },
 });

 // 7. Audit
 if (b.assistedBy) {
 try {
 await writeAudit({
 action: "ASSIST_ENDORSE",
 actorPc: b.assistedBy,
 meta: { endorsementId: created.id, submissionId: created.submissionId },
 });
 } catch (auditErr) {
 // Audit failure must not block the endorsement
 console.error("Audit failed for endorsement", created.id, auditErr.message);
 }
 }

 return res.status(201).json({ ok: true, submissionId: created.submissionId });
 } catch (err) {
 // Unique constraint race map to 409
 if (err.code === "P2002") {
 const target = Array.isArray(err.meta?.target)? err.meta.target.join(","): String(err.meta?.target || "");
 if (target.includes("ninHash")) {
 return res.status(409).json({
 error: "This National ID has already been used for an endorsement.",
 code: "DUPLICATE_NIN",
 });
 }
 if (target.includes("submissionId")) {
 return res.status(201).json({ ok: true, submissionId: req.headers["idempotency-key"] || "unknown", idempotent: true });
 }
 }
 next(err);
 }
});

// GET /api/endorsements/stats public aggregate counts
router.get("/stats", async (_req, res, next) => {
 try {
 const total = await prisma.endorsement.count();
 const byDistrict = await prisma.endorsement.groupBy({
 by: ["district"],
 _count: { _all: true },
 orderBy: { _count: { district: "desc" } },
 });
 const byGender = await prisma.endorsement.groupBy({
 by: ["gender"],
 _count: { _all: true },
 });
 const byRegion = await prisma.endorsement.groupBy({
 by: ["region"],
 _count: { _all: true },
 });
 res.json({
 total,
 byDistrict: byDistrict.map((r) => ({ district: r.district, count: r._count._all })),
 byGender: byGender.map((r) => ({ gender: r.gender, count: r._count._all })),
 byRegion: byRegion.map((r) => ({ region: r.region, count: r._count._all })),
 asOf: new Date().toISOString(),
 });
 } catch (err) {
 next(err);
 }
});

export default router;
