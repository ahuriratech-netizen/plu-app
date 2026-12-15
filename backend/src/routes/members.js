import { Router } from "express";
import { z } from "zod";
import prisma from "../lib/prisma.js";
import { requireAuth, requireCapability } from "../middleware/auth.js";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { generatePcNumber } from "../lib/pcNumber.js";
import { DISTRICT_REGION } from "../data/regions.js";
import { writeAudit } from "../lib/audit.js";
import { deleteUpload } from "../lib/uploads.js";
import fs from "fs";
import path from "path";
import multer from "multer";
import { parse } from "csv-parse/sync";
import { stringify } from "csv-stringify/sync";
const router = Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });


const profileUpdateSchema = z.object({
  name: z.string().min(2, "Name is required"),
  phone: z.string().optional().nullable(),
  alternatePhone: z.string().optional().nullable(),
  email: z.string().email("Invalid email address").optional().or(z.literal("")).nullable(),
  pathway: z.enum(["UGANDA", "DIASPORA"]),

  country: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  region: z.string().optional().nullable(),
  county: z.string().optional().nullable(),
  subCounty: z.string().optional().nullable(),
  parish: z.string().optional().nullable(),
  village: z.string().optional().nullable(),

  identityNumber: z.string().optional().nullable(),
  age: z.coerce.number().min(16, "You must be at least 16 years old").max(120, "Invalid age"),
  sex: z.enum(["MALE", "FEMALE"], { message: "Gender is required" }),
}).superRefine((data, ctx) => {
  if (data.identityNumber && data.identityNumber.trim() !== "") {
    const normalized = data.identityNumber.trim().toUpperCase();
    const ninRegex = /^[A-Z]{2}\d{8,11}[A-Z0-9]{1,3}$/;
    const passportRegex = /^(?=.*\d)[A-Z0-9-]{6,20}$/;
    if (!ninRegex.test(normalized) && !passportRegex.test(normalized)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid National ID (e.g., CM91041234567AB) or Passport number",
        path: ["identityNumber"],
      });
    }
  }

  if (data.pathway === "UGANDA") {
    if (!data.location || !data.location.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "District is required", path: ["location"] });
    }
    if (!data.subCounty || !data.subCounty.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Sub-county is required", path: ["subCounty"] });
    }
    if (!data.village || !data.village.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Village is required", path: ["village"] });
    }
  }

  if (data.pathway === "DIASPORA") {
    if (!data.country || !data.country.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Country of residence is required", path: ["country"] });
    }
  }
});

function formatMemberProfile(m, officer = null) {
  return {
    id: m.id,
    pcNumber: m.pcNumber,
    name: m.name,
    status: m.status,
    phone: m.phone || null,
    alternatePhone: m.alternatePhone || null,
    email: m.email || null,
    pathway: m.pathway,
    location: m.location,
    region: m.region || null,
    county: m.county || null,
    subCounty: m.subCounty || null,
    parish: m.parish || null,
    village: m.village || null,
    country: m.country || null,
    isDiaspora: Boolean(m.isDiaspora),
    identityNumber: m.identityNumber || null,
    age: m.age ?? null,
    sex: m.sex || null,
    assistedBy: m.assistedBy || null,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
    isReviewer: Boolean(m.isReviewer),
    isAdmin: Boolean(m.isAdmin),
    role: m.role || "CADRE",
    photoPath: m.photoPath || null,
    signaturePath: m.signaturePath || null,
    officer,
  };
}

// ---------------------------------------------------------------------------
// GET /api/members/me
// ---------------------------------------------------------------------------
router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const m = req.member;

    let officer = null;
    if (m.role === "OFFICER" || m.role === "DUAL") {
      const o = await prisma.patrioticOfficer.findFirst({
        where: { linkedMemberId: m.id },
        select: {
          poNumber: true,
          name: true,
          role: true,
          status: true,
          photoPath: true,
          location: true,
          region: true,
        },
      });
      if (o) officer = o;
    }

    res.json(formatMemberProfile(m, officer));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// PATCH /api/members/me — Self-service profile editing (no admin gate)
// ---------------------------------------------------------------------------
router.patch("/me", requireAuth, async (req, res, next) => {
  try {
    const data = profileUpdateSchema.parse(req.body);
    const cleanPhone = data.phone ? data.phone.trim().replace(/\s+/g, "") : "";
    const cleanAltPhone = data.alternatePhone ? data.alternatePhone.trim().replace(/\s+/g, "") : "";
    const cleanEmail = data.email ? data.email.trim() : "";

    if (cleanPhone) {
      const existing = await prisma.member.findFirst({
        where: {
          phone: cleanPhone,
          NOT: { id: req.member.id },
        },
      });
      if (existing) {
        return res.status(409).json({ error: "Phone number is already registered to another member" });
      }
    }

    const isDiaspora = data.pathway === "DIASPORA";

    const updated = await prisma.member.update({
      where: { id: req.member.id },
      data: {
        name: data.name.trim(),
        phone: cleanPhone || null,
        alternatePhone: cleanAltPhone || null,
        email: cleanEmail || null,
        pathway: data.pathway,
        isDiaspora,
        country: isDiaspora ? (data.country ? data.country.trim() : null) : null,
        location: data.location && data.location.trim()
          ? data.location.trim()
          : (isDiaspora ? "Diaspora" : "Unknown"),
        region: data.region && data.region.trim() ? data.region.trim() : null,
        county: data.county && data.county.trim() ? data.county.trim() : null,
        subCounty: !isDiaspora && data.subCounty && data.subCounty.trim() ? data.subCounty.trim() : null,
        parish: !isDiaspora && data.parish && data.parish.trim() ? data.parish.trim() : null,
        village: !isDiaspora && data.village && data.village.trim() ? data.village.trim() : null,
        identityNumber: data.identityNumber && data.identityNumber.trim()
          ? data.identityNumber.trim().toUpperCase()
          : null,
        age: Number(data.age),
        sex: data.sex,
      },
    });

    await writeAudit({
      action: "PROFILE_UPDATED",
      actorPc: req.member.pcNumber,
      targetPc: req.member.pcNumber,
      meta: { pathway: data.pathway, location: updated.location, country: updated.country },
    });

    let officer = null;
    if (updated.role === "OFFICER" || updated.role === "DUAL") {
      officer = await prisma.patrioticOfficer.findFirst({
        where: { linkedMemberId: updated.id },
        select: {
          poNumber: true,
          name: true,
          role: true,
          status: true,
          photoPath: true,
          location: true,
          region: true,
        },
      });
    }

    res.json({ ok: true, member: formatMemberProfile(updated, officer) });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// POST /api/members/me/signature
// The holder's signature is compulsory and PERMANENT: it can be set once only.
// It is stored in the database as a PNG data URL (so it survives server restarts,
// which wipe the uploads folder on the hosting plan). Only an admin can reset it.
// ---------------------------------------------------------------------------
const PNG_DATA_URL = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/;
const MAX_SIGNATURE_BYTES = 150 * 1024;

router.post("/me/signature", requireAuth, async (req, res, next) => {
  try {
    if (req.member.signaturePath) {
      return res.status(409).json({ error: "Your signature is already on your card and cannot be changed. Contact PLU if it must be corrected." });
    }
    const image = typeof req.body?.image === "string" ? req.body.image : "";
    const match = image.match(PNG_DATA_URL);
    if (!match) return res.status(400).json({ error: "Signature must be a PNG image." });
    const buffer = Buffer.from(match[1], "base64");
    const isPng = buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    if (!isPng) return res.status(400).json({ error: "Signature must be a PNG image." });
    if (buffer.length > MAX_SIGNATURE_BYTES) return res.status(413).json({ error: "Signature image is too large." });

    // Set only if still empty, so two devices racing cannot overwrite each other.
    const result = await prisma.member.updateMany({
      where: { id: req.member.id, signaturePath: null },
      data: { signaturePath: "data:image/png;base64," + buffer.toString("base64") },
    });
    if (result.count === 0) {
      return res.status(409).json({ error: "Your signature is already on your card and cannot be changed." });
    }
    await writeAudit({ action: "SIGNATURE_SET", actorPc: req.member.pcNumber, targetPc: req.member.pcNumber });
    res.json({ ok: true, signed: true });
  } catch (err) {
    next(err);
  }
});

// Members cannot remove or replace their own signature.
router.delete("/me/signature", requireAuth, (_req, res) => {
  res.status(403).json({ error: "A signature cannot be removed once it is on your card. Contact PLU if it must be corrected." });
});

// DELETE /api/members/:pc/signature: admin-only reset (e.g. a proven mistake).
// The member must then sign again before using the app.
router.delete("/:pc/signature", requireAuth, requireCapability("isAdmin"), async (req, res, next) => {
  try {
    const target = await prisma.member.findUnique({ where: { pcNumber: String(req.params.pc) } });
    if (!target) return res.status(404).json({ error: "Member not found." });
    if (target.signaturePath && target.signaturePath.startsWith("/uploads/")) await deleteUpload(target.signaturePath);
    await prisma.member.update({ where: { id: target.id }, data: { signaturePath: null } });
    await writeAudit({ action: "SIGNATURE_RESET", actorPc: req.member.pcNumber, targetPc: target.pcNumber });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get("/me/assistance", requireAuth, async (req, res) => {
  const helperPc = req.member.pcNumber;
  const [registrations, endorsements] = await Promise.all([
    prisma.member.findMany({
      where: { assistedBy: helperPc },
      select: { pcNumber: true, name: true, status: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.endorsement.findMany({
      where: { assistedBy: helperPc },
      select: { id: true, firstName: true, lastName: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  res.json({
    registrations,
    endorsements: endorsements.map(e => ({ id: e.id, name: [e.firstName, e.lastName].filter(Boolean).join(" "), createdAt: e.createdAt })),
  });
});

// GET /api/members/stats
router.get("/stats", async (_req, res) => {
  const [members, endorsements] = await Promise.all([
    prisma.member.count(),
    prisma.endorsement.count(),
  ]);
  const corruptions = await prisma.corruptionReport.count();
  const districts = await prisma.member.findMany({
    select: { location: true },
    distinct: ["location"],
  });
  res.json({
    members,
    endorsements,
    districts: districts.length,
    corruptions,
  });
});


// GET /api/members/me/activity — recent audit entries for this member
router.get("/me/activity", requireAuth, async (req, res, next) => {
  try {
    const pc = req.member.pcNumber;
    const entries = await prisma.auditLog.findMany({
      where: { OR: [{ actorPc: pc }, { targetPc: pc }] },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, action: true, createdAt: true, meta: true },
    });
    res.json({ entries });
  } catch (err) { next(err); }
});


// GET /api/members/me/card.pdf — printable PLU card (front + back)
router.get("/me/card.pdf", requireAuth, async (req, res, next) => {
  try {
    const m = req.member;
    if (m.photoStatus !== "APPROVED") {
      return res.status(403).json({ error: "Card available only after photo approval." });
    }
    const baseUrl = req.protocol + "://" + req.get("host");
    const photoUrl = m.photoPath
      ? (m.photoPath.startsWith("http") ? m.photoPath : baseUrl + m.photoPath)
      : null;
    const verifyUrl = baseUrl + "/verify?q=" + encodeURIComponent(m.pcNumber);
    const issueDate = new Date(m.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
    const initials = m.name.split(" ").map(s => s[0]).slice(0, 2).join("").toUpperCase();

    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>PLU Card — ${m.pcNumber}</title>
<style>
  @page { size: A6; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; background: #f5f5f5; padding: 10mm; }
  .card {
    width: 85.6mm; height: 53.98mm;
    background: linear-gradient(135deg, #0b0b0b 0%, #1a1a1a 45%, #3a0a0a 100%);
    color: #fff;
    border-radius: 3.5mm;
    position: relative;
    overflow: hidden;
    margin-bottom: 6mm;
    box-shadow: 0 3mm 6mm rgba(0,0,0,0.3);
  }
  .card::before {
    content: "";
    position: absolute; inset: 0;
    background: repeating-linear-gradient(45deg, rgba(255,255,1,0.03) 0, rgba(255,255,1,0.03) 0.2mm, transparent 0.2mm, transparent 1.8mm);
    pointer-events: none;
  }
  .card-front .glow {
    position: absolute; top: -20mm; right: -20mm;
    width: 60mm; height: 60mm; border-radius: 50%;
    background: radial-gradient(circle, rgba(255,255,1,0.15), transparent 70%);
  }

  /* FRONT */
  .header {
    position: absolute; top: 4mm; left: 5mm; right: 5mm;
    display: flex; align-items: center; gap: 2mm;
    z-index: 2;
  }
  .logo { width: 8mm; height: 8mm; border-radius: 50%; border: 0.4mm solid #ffff01; object-fit: cover; }
  .brand { flex: 1; }
  .brand-title { font-size: 2.3mm; color: #ffff01; font-weight: 900; letter-spacing: 0.4mm; text-transform: uppercase; line-height: 1.1; }
  .brand-sub { font-size: 1.4mm; color: rgba(255,255,255,0.5); letter-spacing: 0.3mm; text-transform: uppercase; margin-top: 0.3mm; }
  .status-badge {
    font-size: 1.5mm; font-weight: 900; text-transform: uppercase; letter-spacing: 0.3mm;
    padding: 1mm 2mm; border-radius: 2mm;
    background: ${m.status === "ACTIVE" ? "rgba(16,185,129,0.9)" : "rgba(251,191,36,0.95)"};
    color: ${m.status === "ACTIVE" ? "#fff" : "#0b0b0b"};
    border: 0.3mm solid ${m.status === "ACTIVE" ? "rgba(16,185,129,0.5)" : "rgba(251,191,36,0.7)"};
  }

  .photo-box {
    position: absolute; left: 5mm; top: 15mm;
    width: 20mm; height: 25mm;
    border-radius: 1.5mm;
    border: 0.5mm solid #ffff01;
    overflow: hidden;
    background: #1a1a1a;
    z-index: 2;
    box-shadow: 0 1.5mm 3mm rgba(255,255,1,0.15);
  }
  .photo-box img { width: 100%; height: 100%; object-fit: cover; }
  .photo-placeholder {
    width: 100%; height: 100%;
    display: flex; align-items: center; justify-content: center;
    color: #444; font-size: 6mm; font-weight: 900;
  }
  .photo-badge {
    position: absolute; bottom: -1.5mm; right: -1.5mm;
    font-size: 1.2mm; font-weight: 900; letter-spacing: 0.2mm;
    padding: 0.5mm 1.2mm; border-radius: 1mm;
    background: ${m.photoStatus === "APPROVED" ? "rgba(16,185,129,1)" : "rgba(251,191,36,1)"};
    color: ${m.photoStatus === "APPROVED" ? "#fff" : "#0b0b0b"};
    border: 0.3mm solid #0b0b0b;
    z-index: 3;
  }

  .info { position: absolute; left: 28mm; top: 15mm; right: 5mm; z-index: 2; }
  .field { margin-bottom: 2.2mm; }
  .field-label { font-size: 1.3mm; color: rgba(255,255,255,0.45); letter-spacing: 0.3mm; text-transform: uppercase; font-weight: 700; margin-bottom: 0.3mm; }
  .field-value { font-size: 2.6mm; color: #fff; font-weight: 700; line-height: 1.1; }
  .field-value.pc { font-family: "Courier New", monospace; color: #ffff01; font-size: 2.8mm; letter-spacing: 0.1mm; }
  .field-value.small { font-size: 2mm; font-weight: 500; }

  .footer {
    position: absolute; bottom: 3mm; left: 5mm; right: 5mm;
    display: flex; justify-content: space-between; align-items: flex-end;
    z-index: 2;
    border-top: 0.2mm solid rgba(255,255,255,0.15);
    padding-top: 1.5mm;
  }
  .footer-left { font-size: 1.4mm; color: rgba(255,255,255,0.4); text-transform: uppercase; letter-spacing: 0.2mm; }
  .footer-right { font-size: 1.4mm; color: #ffff01; text-transform: uppercase; letter-spacing: 0.2mm; font-weight: 900; }
  .signature { position: absolute; bottom: 6.5mm; right: 5mm; width: 20mm; text-align: center; z-index: 2; }
  .signature-line { border-top: 0.2mm solid rgba(255,255,255,0.4); margin-bottom: 0.5mm; }
  .signature-label { font-size: 1.1mm; color: rgba(255,255,255,0.4); text-transform: uppercase; letter-spacing: 0.2mm; }

  .qr { position: absolute; right: 5mm; top: 15mm; width: 12mm; height: 12mm; background: #fff; padding: 0.5mm; border-radius: 1mm; z-index: 2; }
  .qr img { width: 100%; height: 100%; }

  /* BACK */
  .card-back .back-header {
    position: absolute; top: 3mm; left: 4mm; right: 4mm;
    font-size: 1.8mm; font-weight: 900; color: #ffff01; letter-spacing: 0.4mm; text-transform: uppercase;
    text-align: center;
  }
  .hologram {
    position: absolute; top: 6mm; left: 4mm; right: 4mm; height: 2mm;
    background: repeating-linear-gradient(90deg, #ffff01, #ff6b6b, #4ecdc4, #a29bfe, #ffff01);
    border-radius: 0.5mm;
    opacity: 0.8;
  }
  .back-content {
    position: absolute; top: 10mm; left: 4mm; right: 4mm; bottom: 12mm;
    font-size: 1.6mm; color: rgba(255,255,255,0.85); line-height: 1.5;
  }
  .back-content h3 { font-size: 1.7mm; color: #ffff01; text-transform: uppercase; letter-spacing: 0.3mm; margin-bottom: 1mm; font-weight: 900; }
  .back-content p { margin-bottom: 1mm; }
  .back-content .contact { font-size: 1.5mm; color: rgba(255,255,255,0.65); }
  .back-footer {
    position: absolute; bottom: 3mm; left: 4mm; right: 4mm;
    display: flex; justify-content: space-between; align-items: flex-end;
    font-size: 1.3mm; color: rgba(255,255,255,0.4); text-transform: uppercase; letter-spacing: 0.2mm;
  }
  .barcode { height: 5mm; background: #fff; border-radius: 0.5mm; padding: 0.3mm 0.5mm; font-family: monospace; font-size: 1.5mm; display: flex; align-items: center; justify-content: center; color: #000; letter-spacing: -0.2mm; }
  .serial { font-family: "Courier New", monospace; color: #ffff01; font-weight: 900; font-size: 1.5mm; }

  @media print {
    body { background: none; padding: 0; }
    .card { box-shadow: none; margin: 2mm; }
  }
</style>
<script>
  window.addEventListener("load", function() {
    setTimeout(function() { window.print(); }, 500);
  });
</script>
</head>
<body>

<!-- â•â• FRONT â•â• -->
<div class="card card-front">
  <div class="glow"></div>
  <div class="header">
    <img class="logo" src="${baseUrl}/plu-logo-96.png" alt="PLU" />
    <div class="brand">
      <div class="brand-title">Patriotic League of Uganda</div>
      <div class="brand-sub">Official Membership Card</div>
    </div>
    <div class="status-badge">${m.status === "ACTIVE" ? "Verified" : "Tentative"}</div>
  </div>

  <div class="photo-box">
    ${photoUrl ? `<img src="${photoUrl}" alt="" />` : `<div class="photo-placeholder">${initials}</div>`}
    <div class="photo-badge">${m.photoStatus === "APPROVED" ? "✓ Verified" : "Pending"}</div>
  </div>

  <div class="info">
    <div class="field">
      <div class="field-label">Full Name</div>
      <div class="field-value">${m.name}</div>
    </div>
    <div class="field">
      <div class="field-label">PC Number</div>
      <div class="field-value pc">${m.pcNumber}</div>
    </div>
    <div class="field">
      <div class="field-label">District</div>
      <div class="field-value small">${m.location || "—"}</div>
    </div>
  </div>

  <div class="qr">
    <img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(verifyUrl)}" alt="Verify QR" />
  </div>

  <div class="signature">
    <div class="signature-line"></div>
    <div class="signature-label">Member Signature</div>
  </div>

  <div class="footer">
    <div class="footer-left">Issued ${issueDate}</div>
    <div class="footer-right">${m.role || "CADRE"}</div>
  </div>
</div>

<!-- â•â• BACK â•â• -->
<div class="card card-back">
  <div class="back-header">Patriotic League of Uganda</div>
  <div class="hologram"></div>

  <div class="back-content">
    <h3>Verify this card</h3>
    <p>Scan the QR code on the front, or visit <strong>plu-mobi.test/verify</strong> and enter the PC number below.</p>
    <div class="barcode">${m.pcNumber} · ${m.name.replace(/[^A-Z]/gi, "").toUpperCase()}</div>

    <h3 style="margin-top: 2mm;">Member details</h3>
    <p>${m.pathway === "DIASPORA" ? "Diaspora · " + (m.country || "—") : [m.subCounty, m.region].filter(Boolean).join(" · ") || "—"}</p>
    <p class="contact">For support: support@plu-mobi.test</p>
  </div>

  <div class="back-footer">
    <div>Serial · ${m.pcNumber.replace("PC-", "PLU-")}-${new Date(m.createdAt).getFullYear()}</div>
    <div class="serial">${m.pcNumber}</div>
  </div>
</div>

</body></html>`;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(html);
  } catch (err) { next(err); }
});

export default router;

// === F1: Bulk member import + export ===
router.get("/bulk-template", (_req, res) => {
  const csv = "name,phone,email,district,role\nJohn Doe,0700000000,john@example.com,Kampala,CADRE\n";
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=member-import-template.csv");
  res.send(csv);
});

router.post("/bulk-import/preview", requireAuth, requireCapability("isAdmin"), upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const rows = parse(req.file.buffer.toString("utf8"), { columns: true, skip_empty_lines: true, trim: true });
    const preview = { newRows: [], duplicates: [], invalid: [] };
    for (const [i, row] of rows.entries()) {
      const { name, phone, email, district, role } = row;
      const rowNo = i + 2;
      if (!name || !phone) {
        preview.invalid.push({ row: rowNo, data: row, reason: "Missing name or phone" });
        continue;
      }
      const existing = await prisma.member.findFirst({ where: { phone } });
      if (existing) {
        preview.duplicates.push({ row: rowNo, data: row, existingId: existing.id, existingName: existing.name });
      } else {
        preview.newRows.push({ row: rowNo, data: row });
      }
    }
    res.json({ total: rows.length, willCreate: preview.newRows.length, duplicateCount: preview.duplicates.length, invalidCount: preview.invalid.length, preview });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post("/bulk-import", requireAuth, requireCapability("isAdmin"), upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const merge = req.body.merge === "true";
    const rows = parse(req.file.buffer.toString("utf8"), { columns: true, skip_empty_lines: true, trim: true });
    const results = { created: 0, updated: 0, skipped: 0, errors: [] };
    for (const [i, row] of rows.entries()) {
      const { name, phone, email, district, role } = row;
      const rowNo = i + 2;
      if (!name || !phone) { results.errors.push({ row: rowNo, error: "Missing name or phone" }); results.skipped++; continue; }
      const existing = await prisma.member.findFirst({ where: { phone } });
      if (existing) {
        if (merge) {
          await prisma.member.update({
            where: { id: existing.id },
            data: { name: name || existing.name, email: email || existing.email, location: district || existing.location, region: (district && DISTRICT_REGION[district]) || existing.region, role: role || existing.role },
          });
          results.updated++;
        } else { results.skipped++; }
        continue;
      }
      // Imported members get a random PIN; they set their own via "Forgot PIN".
      const pinHash = await bcrypt.hash(crypto.randomBytes(16).toString("hex"), Number(process.env.PIN_SALT_ROUNDS || 12));
      await prisma.member.create({
        data: {
          pcNumber: await generatePcNumber(),
          name, phone, email: email || null,
          pathway: "UGANDA",
          location: district || "Unknown",
          region: (district && DISTRICT_REGION[district]) || null,
          role: role || "CADRE",
          status: "TENTATIVE",
          pinHash,
        },
      });
      results.created++;
    }
    res.json(results);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get("/export", requireAuth, requireCapability("isAdmin"), async (req, res) => {
  try {
    const { district, role, status } = req.query;
    const where = {};
    if (district) where.location = district;
    if (role) where.role = role;
    if (status) where.status = status;
    const members = await prisma.member.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: { pcNumber: true, name: true, phone: true, email: true, location: true, role: true, status: true, points: true, createdAt: true },
    });
    const rows = members.map(m => ({ ...m, district: m.location, createdAt: m.createdAt.toISOString() }));
    const csv = stringify(rows, { header: true, columns: ["pcNumber","name","phone","email","district","role","status","points","createdAt"] });
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename=members-export-${Date.now()}.csv`);
    res.send(csv);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
// === end F1 ===

