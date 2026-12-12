// server/src/routes/admin.js
//
// All routes are isAdmin-gated (see router.use below).
//
// 8a additions:
//   GET /api/admin/stats?period=1d|1w|1m|1y   — live, period-filtered dashboard stats
//   GET /api/admin/export?period=1d|1w|1m|1y  — CSV download of members in period
//
// Existing user-management routes are unchanged.

import { Router } from "express";
import prisma from "../lib/prisma.js";
import { awardPoints } from "../lib/points.js";
import { requireAuth, requireCapability } from "../middleware/auth.js";
import { writeAudit } from "../lib/audit.js";

const router = Router();

// Every endpoint requires isAdmin = true
router.use(requireAuth, requireCapability("isAdmin"));

// ---------------------------------------------------------------------------
// Period helpers (shared by /stats and /export)
// ---------------------------------------------------------------------------
const PERIOD_MS = {
  "1d": 24 * 60 * 60 * 1000,
  "1w": 7 * 24 * 60 * 60 * 1000,
  "1m": 30 * 24 * 60 * 60 * 1000,
  "1y": 365 * 24 * 60 * 60 * 1000,
};

function resolvePeriod(raw) {
  const key = String(raw || "1m").toLowerCase();
  return PERIOD_MS[key] ? key : "1m";
}

function cutoffFor(periodKey) {
  return new Date(Date.now() - PERIOD_MS[periodKey]);
}

// Bucket registrations for the chart.
//   1d  -> hourly (24 buckets)
//   1w  -> daily   (7 buckets)
//   1m  -> daily   (30 buckets)
//   1y  -> monthly (12 buckets)
function buildBuckets(periodKey, now = new Date()) {
  const buckets = [];
  if (periodKey === "1d") {
    const start = new Date(now);
    start.setMinutes(0, 0, 0);
    for (let i = 23; i >= 0; i--) {
      const b = new Date(start.getTime() - i * 60 * 60 * 1000);
      buckets.push({ key: b.toISOString(), label: b.toISOString().slice(11, 16) });
    }
  } else if (periodKey === "1w" || periodKey === "1m") {
    const days = periodKey === "1w" ? 7 : 30;
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    for (let i = days - 1; i >= 0; i--) {
      const b = new Date(start.getTime() - i * 24 * 60 * 60 * 1000);
      buckets.push({ key: b.toISOString().slice(0, 10), label: b.toISOString().slice(5, 10) });
    }
  } else {
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.UTC(y, m - i, 1));
      buckets.push({ key: d.toISOString().slice(0, 7), label: d.toISOString().slice(0, 7) });
    }
  }
  return buckets;
}

function bucketKeyFor(periodKey, date) {
  const d = new Date(date);
  if (periodKey === "1d") {
    d.setMinutes(0, 0, 0);
    return d.toISOString();
  }
  if (periodKey === "1w" || periodKey === "1m") {
    return d.toISOString().slice(0, 10);
  }
  return d.toISOString().slice(0, 7);
}

// ---------------------------------------------------------------------------
// User management (unchanged)
// ---------------------------------------------------------------------------

/**
 * GET /api/admin/users
 * Paginated user list with optional search and role filter.
 */
router.get("/users", async (req, res, next) => {
  try {
    const q = (req.query.q || "").toString().trim();
    const role = (req.query.role || "all").toString();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const where = {};
    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { pcNumber: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
      ];
    }
    if (role === "admins") where.isAdmin = true;
    else if (role === "reviewers") where.isReviewer = true;
    else if (role === "members") { where.isAdmin = false; where.isReviewer = false; }

    const [total, users] = await Promise.all([
      prisma.member.count({ where }),
      prisma.member.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          pcNumber: true,
          name: true,
          phone: true,
          email: true,
          location: true,
          status: true,
          isAdmin: true,
          isReviewer: true,
          createdAt: true,
        },
      }),
    ]);

    res.json({
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      users,
    });
  } catch (err) { next(err); }
});

/**
 * PATCH /api/admin/users/:id
 * Update role flags. Cannot demote yourself.
 */
router.patch("/users/:id", async (req, res, next) => {
  try {
    const { isAdmin, isReviewer } = req.body;
    const target = await prisma.member.findUnique({ where: { id: req.params.id } });
    if (!target) return res.status(404).json({ error: "User not found" });

    if (req.member.id === target.id && isAdmin === false) {
      return res.status(400).json({ error: "You cannot remove your own admin access" });
    }

    const data = {};
    if (typeof isAdmin === "boolean") data.isAdmin = isAdmin;
    if (typeof isReviewer === "boolean") data.isReviewer = isReviewer;
    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: "No valid fields to update" });
    }

    const updated = await prisma.member.update({
      where: { id: target.id },
      data,
      select: { id: true, pcNumber: true, name: true, isAdmin: true, isReviewer: true, status: true },
    });

    await writeAudit({
      action: "ADMIN_UPDATE_ROLE",
      actorPc: req.member.pcNumber,
      targetPc: target.pcNumber,
      meta: { changes: data },
    });

    res.json({ ok: true, user: updated });
  } catch (err) { next(err); }
});

/**
 * POST /api/admin/users/:id/suspend
 */
router.post("/users/:id/suspend", async (req, res, next) => {
  try {
    const { reason } = req.body || {};
    const target = await prisma.member.findUnique({ where: { id: req.params.id } });
    if (!target) return res.status(404).json({ error: "User not found" });

    if (req.member.id === target.id) {
      return res.status(400).json({ error: "You cannot suspend your own account" });
    }

    await prisma.member.update({
      where: { id: target.id },
      data: { status: "SUSPENDED" },
    });

    await writeAudit({
      action: "ADMIN_SUSPEND",
      actorPc: req.member.pcNumber,
      targetPc: target.pcNumber,
      meta: { reason: reason || null },
    });

    res.json({ ok: true, status: "SUSPENDED" });
  } catch (err) { next(err); }
});

/**
 * POST /api/admin/users/:id/activate
 */
router.post("/users/:id/activate", async (req, res, next) => {
  try {
    const { reason } = req.body || {};
    const target = await prisma.member.findUnique({ where: { id: req.params.id } });
    if (!target) return res.status(404).json({ error: "User not found" });

    await prisma.member.update({
      where: { id: target.id },
      data: { status: "ACTIVE" },
    });

    await writeAudit({
      action: "ADMIN_ACTIVATE",
      actorPc: req.member.pcNumber,
      targetPc: target.pcNumber,
      meta: { reason: reason || null },
    });

    res.json({ ok: true, status: "ACTIVE" });
  } catch (err) { next(err); }
});

// ===========================================================================
// 8a — Admin stats + export
// ===========================================================================

/**
 * GET /api/admin/stats?period=1d|1w|1m|1y
 *
 * Totals are all-time. newInPeriod / registrationsSeries / byRegion are
 * scoped to the period. Point-in-time fields (activeRegions, pendingReviews,
 * recentlyActive, corruption stage/category/verdict) are NOT period-scoped.
 *
 * recentlyActive is derived from updatedAt within the last 30 days — it
 * reflects last profile activity, not login. No lastLoginAt column exists.
 */
router.get("/stats", async (req, res, next) => {
  try {
    const period = resolvePeriod(req.query.period);
    const cutoff = cutoffFor(period);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalMembers,
      newInPeriod,
      membersInPeriod,
      allRegions,
      pendingReviews,
      recentlyActiveCount,
      corruptionTotal,
      byStage,
      byCategory,
      byVerdict,
    ] = await Promise.all([
      prisma.member.count(),
      prisma.member.count({ where: { createdAt: { gte: cutoff } } }),
      prisma.member.findMany({
        where: { createdAt: { gte: cutoff } },
        select: { region: true, createdAt: true },
      }),
      prisma.member.findMany({
        select: { region: true },
        distinct: ["region"],
        where: { region: { not: null } },
      }),
      prisma.member.count({ where: { status: "TENTATIVE" } }),
      prisma.member.count({ where: { updatedAt: { gte: thirtyDaysAgo } } }),
      prisma.corruptionReport.count(),
      prisma.corruptionReport.groupBy({ by: ["stage"], _count: { _all: true } }),
      prisma.corruptionReport.groupBy({ by: ["category"], _count: { _all: true } }),
      prisma.corruptionReport.groupBy({ by: ["verdict"], _count: { _all: true } }),
    ]);

    const regionMap = new Map();
    for (const m of membersInPeriod) {
      const r = m.region || "Unspecified";
      regionMap.set(r, (regionMap.get(r) || 0) + 1);
    }
    const byRegion = Array.from(regionMap.entries())
      .map(([region, count]) => ({ region, count }))
      .sort((a, b) => b.count - a.count);

    const buckets = buildBuckets(period);
    const bucketCounts = new Map(buckets.map((b) => [b.key, 0]));
    for (const m of membersInPeriod) {
      const k = bucketKeyFor(period, m.createdAt);
      if (bucketCounts.has(k)) bucketCounts.set(k, bucketCounts.get(k) + 1);
    }
    const registrationsSeries = buckets.map((b) => ({
      bucket: b.label,
      count: bucketCounts.get(b.key) || 0,
    }));

    res.json({
      period,
      totalMembers,
      newInPeriod,
      activeRegions: allRegions.length,
      pendingReviews,
      recentlyActive: {
        active: recentlyActiveCount,
        inactive: totalMembers - recentlyActiveCount,
      },
      byRegion,
      registrationsSeries,
      corruption: {
        total: corruptionTotal,
        byStage: byStage.map((r) => ({ stage: r.stage, count: r._count._all })),
        byCategory: byCategory.map((r) => ({ category: r.category, count: r._count._all })),
        byVerdict: byVerdict
          .filter((r) => r.verdict)
          .map((r) => ({ verdict: r.verdict, count: r._count._all })),
      },
    });
  } catch (err) { next(err); }
});

/**
 * GET /api/admin/export?period=1d|1w|1m|1y
 *
 * CSV of members created within the period. One row per member.
 */
router.get("/export", async (req, res, next) => {
  try {
    const period = resolvePeriod(req.query.period);
    const cutoff = cutoffFor(period);

    const members = await prisma.member.findMany({
      where: { createdAt: { gte: cutoff } },
      orderBy: { createdAt: "desc" },
      select: {
        pcNumber: true,
        name: true,
        phone: true,
        email: true,
        region: true,
        location: true,
        status: true,
        role: true,
        isReviewer: true,
        isAdmin: true,
        assistedBy: true,
        createdAt: true,
      },
    });

    const header = [
      "PC Number",
      "Name",
      "Phone",
      "Email",
      "Region",
      "District",
      "Status",
      "Role",
      "Reviewer",
      "Admin",
      "Assisted By",
      "Created At",
    ];

    function csvCell(v) {
      if (v === null || v === undefined) return "";
      const s = String(v);
      if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
      return s;
    }

    const lines = [header.join(",")];
    for (const m of members) {
      lines.push([
        csvCell(m.pcNumber),
        csvCell(m.name),
        csvCell(m.phone),
        csvCell(m.email),
        csvCell(m.region),
        csvCell(m.location),
        csvCell(m.status),
        csvCell(m.role),
        csvCell(m.isReviewer ? "YES" : "NO"),
        csvCell(m.isAdmin ? "YES" : "NO"),
        csvCell(m.assistedBy),
        csvCell(m.createdAt.toISOString()),
      ].join(","));
    }
    const csv = lines.join("\r\n") + "\r\n";

    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="plu-members-${period}-${stamp}.csv"`
    );
    res.send(csv);
  } catch (err) { next(err); }
});

// POST /api/admin/points/award - admin manually awards points to a member
router.post("/points/award", async (req, res) => {
  try {
    const { points, reason } = req.body || {};
    let memberId = req.body?.memberId;
    const pcNumber = req.body?.pcNumber || req.body?.pcNo;
    if ((!memberId && !pcNumber) || !points || !Number.isInteger(Number(points))) {
      return res.status(400).json({ error: "memberId or pcNumber, and integer points, are required" });
    }
    if (!memberId) {
      const target = await prisma.member.findUnique({ where: { pcNumber: String(pcNumber).trim().toUpperCase() }, select: { id: true } });
      if (!target) return res.status(404).json({ error: "Member not found" });
      memberId = target.id;
    }
    if (Math.abs(Number(points)) > 1000) {
      return res.status(400).json({ error: "Cannot award more than 1000 points at once" });
    }
    const result = await awardPoints(memberId, Number(points), reason || "admin_award");
    if (!result) return res.status(404).json({ error: "Member not found" });
    res.json({ ok: true, member: result });
  } catch (err) {
    console.error("[admin/points/award]", err);
    res.status(500).json({ error: "Failed to award points" });
  }
});
export default router;