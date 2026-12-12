import { caseAdvanceLimiter } from "../lib/rate-limits.js";
import { Router } from "express";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { requirePermission } from "../middleware/permissions.js";
import { isTransitionAllowed, allowedNextStages, STAGES } from "../lib/case-workflow.js";
import { writeAudit } from "../lib/audit.js";
import { notify } from "../lib/notifications.js";

const router = Router();
router.use(requireAuth);

async function loadRoles(member) {
  if (member._roles) return;
  const userRoles = await prisma.userRole.findMany({
    where: { memberId: member.id },
    include: { role: true },
  });
  member._roles = userRoles.map(function(ur) { return ur.role.name; });
}

router.get("/", async function(req, res, next) {
  try {
    await loadRoles(req.member);
    const roles = req.member._roles || [];

    let where = {};
    if (roles.indexOf("SUPER_ADMIN") === -1 && roles.indexOf("ADMIN") === -1) {
      const stageMap = {
        LEGAL: ["LEGAL_REVIEW"],
        INVESTIGATION: ["INVESTIGATION"],
        PROSECUTION: ["PROSECUTION", "COURT"],
        COURT: ["COURT", "VERDICT", "CLOSED"],
      };
      const visibleStages = [];
      for (const r of roles) {
        if (stageMap[r]) visibleStages.push.apply(visibleStages, stageMap[r]);
      }
      if (visibleStages.length === 0) visibleStages.push("RECEIVED");
      where = { stage: { in: visibleStages } };
    }

    const cases = await prisma.corruptionReport.findMany({
      where: where,
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: {
        id:true, trackingCode:true, category:true, stage:true, status:true,
        description:true, location:true, region:true, createdAt:true, updatedAt:true,
      },
    });
    res.json({ cases: cases, count: cases.length, roles: roles });
  } catch (err) { next(err); }
});

router.get("/:id", async function(req, res, next) {
  try {
    await loadRoles(req.member);
    const roles = req.member._roles || [];

    const c = await prisma.corruptionReport.findUnique({
      where: { id: req.params.id },
      include: {
        transitions: { orderBy: { createdAt: "asc" } },
        assignments: { where: { releasedAt: null } },
        evidence: true,
      },
    });
    if (!c) return res.status(404).json({ error: "Case not found" });

    res.json({ case: c, roles: roles, allowedNextStages: allowedNextStages(c.stage, roles) });
  } catch (err) { next(err); }
});

router.post("/:id/advance", caseAdvanceLimiter, async function(req, res, next) {
  try {
    await loadRoles(req.member);
    const roles = req.member._roles || [];
    const toStage = req.body.toStage;
    const reason = req.body.reason;

    if (!toStage || STAGES.indexOf(toStage) === -1) {
      return res.status(400).json({ error: "Invalid target stage" });
    }

    const c = await prisma.corruptionReport.findUnique({ where: { id: req.params.id } });
    if (!c) return res.status(404).json({ error: "Case not found" });

    if (!isTransitionAllowed(c.stage, toStage, roles)) {
      return res.status(403).json({
        error: "Transition not allowed",
        from: c.stage,
        to: toStage,
        yourRoles: roles,
        allowedNext: allowedNextStages(c.stage, roles),
      });
    }

    const result = await prisma.$transaction(async function(tx) {
      await tx.corruptionReport.update({
        where: { id: c.id },
        data: { stage: toStage, status: toStage },
      });
      return await tx.caseTransition.create({
        data: {
          caseId: c.id,
          fromStage: c.stage,
          toStage: toStage,
          actorId: req.member.id,
          reason: reason || null,
        },
      });
    });

    try {
      await writeAudit({
        action: "CASE_TRANSITION",
        actorPc: req.member.pcNumber,
        meta: { caseId: c.id, from: c.stage, to: toStage, reason: reason || null },
      });
    try {
      await notify("CASE_TRANSITION", req.member, {
        name: req.member.name,
        trackingCode: c.trackingCode,
        fromStage: c.stage,
        toStage: toStage,
      });
    } catch (e) { console.error("notify failed:", e.message); }
    } catch (e) { console.error("audit failed", e.message); }

    res.json({ ok: true, transition: result, newStage: toStage });
  } catch (err) { next(err); }
});

router.post("/:id/assign", async function(req, res, next) {
  try {
    const memberId = req.body.memberId;
    const role = req.body.role;
    if (!memberId || !role) return res.status(400).json({ error: "memberId and role required" });
    const assignment = await prisma.caseAssignment.create({
      data: { caseId: req.params.id, memberId: memberId, role: role },
    });
    res.json({ ok: true, assignment: assignment });
  } catch (err) { next(err); }
});

router.get("/:id/transitions", async function(req, res, next) {
  try {
    const transitions = await prisma.caseTransition.findMany({
      where: { caseId: req.params.id },
      orderBy: { createdAt: "asc" },
      include: { actor: { select: { pcNumber:true, name:true } } },
    });
    res.json({ transitions: transitions });
  } catch (err) { next(err); }
});

export default router;
