import { Router } from "express";
import prisma from "../lib/prisma.js";
import { parsePage, buildMeta } from "../lib/paginate.js";
import { requireAuth, requireCapability } from "../middleware/auth.js";

const router = Router();

// Personal fields that are never shown in the public directory.
const PRIVATE_FIELDS = ["identityNumber", "dateOfBirth", "maritalStatus", "sex", "village", "parish", "subCounty", "county", "linkedMemberId"];

function serialize(officer, includePrivate) {
  const base = { ...officer };
  if (!includePrivate) {
    for (const f of PRIVATE_FIELDS) delete base[f];
    if (!officer.publicContact) {
      delete base.phone;
      delete base.email;
    }
  }
  return base;
}

// GET /api/officers - public list with filters
router.get("/", async (req, res) => {
  try {
    const q = (req.query.q || "").toString().trim();
    const level = req.query.level ? req.query.level.toString() : null;
    const region = req.query.region ? req.query.region.toString() : null;
    const district = req.query.district ? req.query.district.toString() : null;
    const status = (req.query.status || "ACTIVE").toString();

    const where = { status: status };
    if (level) where.level = level;
    if (region) where.region = region;
    if (district) where.district = district;
    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { poNumber: { contains: q, mode: "insensitive" } },
        { role: { contains: q, mode: "insensitive" } },
        { location: { contains: q, mode: "insensitive" } },
        { district: { contains: q, mode: "insensitive" } },
      ];
    }

    const p = parsePage(req, 50);
    const total = await prisma.patrioticOfficer.count({ where: where });
    const officers = await prisma.patrioticOfficer.findMany({
      where: where,
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      skip: p.skip,
      take: p.limit,
    });

    res.json({
      officers: officers.map(function(o) { return serialize(o, false); }),
      meta: buildMeta(total, p.page, p.limit),
    });
  } catch (e) {
    console.error("[officers list]", e);
    res.status(500).json({ error: "Failed to load officers" });
  }
});

// GET /api/officers/export.csv - public CSV
router.get("/export.csv", async (_req, res) => {
  try {
    const officers = await prisma.patrioticOfficer.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ level: "asc" }, { displayOrder: "asc" }, { name: "asc" }],
    });
    const cols = ["name","poNumber","role","level","region","district","phone","email","status"];
    const lines = [cols.join(",")];
    for (const o of officers) {
      const row = cols.map(function(c) {
        const v = o[c];
        if (v == null) return "";
        const s = String(v);
        return /[",\n]/.test(s) ? "\"" + s.replace(/"/g, "\"\"") + "\"" : s;
      }).join(",");
      lines.push(row);
    }
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=officers.csv");
    res.send(lines.join("\n"));
  } catch (e) {
    console.error("[officers export]", e);
    res.status(500).json({ error: "Export failed" });
  }
});

// GET /api/officers/admin/all - reviewer sees private fields too
router.get("/admin/all", requireAuth, requireCapability("isReviewer"), async (req, res) => {
  try {
    const p = parsePage(req, 100);
    const total = await prisma.patrioticOfficer.count();
    const officers = await prisma.patrioticOfficer.findMany({
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      skip: p.skip,
      take: p.limit,
    });
    res.json({
      officers: officers.map(function(o) { return serialize(o, true); }),
      meta: buildMeta(total, p.page, p.limit),
    });
  } catch (e) {
    res.status(500).json({ error: "Failed" });
  }
});

// GET /api/officers/:id
router.get("/:id", async (req, res) => {
  try {
    const officer = await prisma.patrioticOfficer.findUnique({ where: { id: req.params.id } });
    if (!officer) return res.status(404).json({ error: "Not found" });
    res.json({ officer: serialize(officer, false) });
  } catch (e) {
    res.status(500).json({ error: "Failed" });
  }
});

// POST /api/officers - reviewer
router.post("/", requireAuth, requireCapability("isReviewer"), async (req, res) => {
  const b = req.body;
  if (!b.name || !b.role || !b.poNumber) {
    return res.status(400).json({ error: "name, role, poNumber required" });
  }
  try {
    const officer = await prisma.patrioticOfficer.create({
      data: {
        name: b.name,
        role: b.role,
        poNumber: b.poNumber,
        location: b.location || "",
        level: b.level || "district",
        region: b.region || null,
        district: b.district || null,
        phone: b.phone || null,
        email: b.email || null,
        photoPath: b.photoPath || null,
        bio: b.bio || null,
        appointedAt: b.appointedAt ? new Date(b.appointedAt) : null,
        termEndsAt: b.termEndsAt ? new Date(b.termEndsAt) : null,
        status: b.status || "ACTIVE",
        publicContact: !!b.publicContact,
        displayOrder: Number(b.displayOrder) || 0,
      },
    });
    res.status(201).json({ officer: serialize(officer, true) });
  } catch (e) {
    if (e.code === "P2002") return res.status(409).json({ error: "poNumber already exists" });
    console.error("[officers create]", e);
    res.status(500).json({ error: "Failed" });
  }
});

// PATCH /api/officers/:id - reviewer
router.patch("/:id", requireAuth, requireCapability("isReviewer"), async (req, res) => {
  const b = req.body;
  const data = {};
  const strFields = ["name","role","poNumber","location","level","region","district","phone","email","photoPath","bio","status"];
  for (const f of strFields) if (b[f] !== undefined) data[f] = b[f];
  if (b.appointedAt !== undefined) data.appointedAt = b.appointedAt ? new Date(b.appointedAt) : null;
  if (b.termEndsAt !== undefined) data.termEndsAt = b.termEndsAt ? new Date(b.termEndsAt) : null;
  if (b.publicContact !== undefined) data.publicContact = !!b.publicContact;
  if (b.displayOrder !== undefined) data.displayOrder = Number(b.displayOrder) || 0;

  try {
    const officer = await prisma.patrioticOfficer.update({
      where: { id: req.params.id },
      data: data,
    });
    res.json({ officer: serialize(officer, true) });
  } catch (e) {
    if (e.code === "P2025") return res.status(404).json({ error: "Not found" });
    res.status(500).json({ error: "Failed" });
  }
});

// DELETE /api/officers/:id - soft delete
router.delete("/:id", requireAuth, requireCapability("isReviewer"), async (req, res) => {
  try {
    const officer = await prisma.patrioticOfficer.update({
      where: { id: req.params.id },
      data: { status: "RETIRED" },
    });
    res.json({ ok: true, officer: serialize(officer, true) });
  } catch (e) {
    res.status(404).json({ error: "Not found" });
  }
});

export default router;