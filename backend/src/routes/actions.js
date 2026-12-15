import { Router } from "express";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { awardPoints, BADGES, generateReferralCode, getMemberRank } from "../lib/points.js";

/**
 * Action Centre: members earn points for real party actions, keep a daily
 * check-in streak, collect badges and invite others.
 *
 * Only small, low-value actions can be claimed by the member (check-in, share,
 * reading). High-value points (recruiting, events, training) are awarded by the
 * server when the thing really happens, so they cannot be farmed.
 */
const router = Router();

// "once": one time ever. "daily": once per day (Uganda time). "auto": server-awarded.
const ACTIONS = [
  { key: "daily_checkin", title: "Daily check-in", description: "Open PLU Mobi and check in every day to build your streak.", points: 2, freq: "daily", claim: true },
  { key: "share_invite", title: "Share your invite link", description: "Send your personal link to friends on WhatsApp or SMS.", points: 2, freq: "daily", claim: true },
  { key: "sign_card", title: "Sign your membership card", description: "Add your signature to complete your card.", points: 5, freq: "once", claim: true, link: "/settings" },
  { key: "profile_complete", title: "Complete your profile", description: "Photo, sub-county, village and emergency contact.", points: 5, freq: "once", claim: true, link: "/settings" },
  { key: "read_manifesto", title: "Read the PLU manifesto", description: "Know what PLU stands for.", points: 3, freq: "once", claim: true, link: "/manifesto" },
  { key: "meet_leaders", title: "Meet your leaders", description: "See the PLU leadership team.", points: 3, freq: "once", claim: true, link: "/leadership" },
  { key: "event_rsvp", title: "Attend a PLU event", description: "RSVP to an upcoming event.", points: 5, freq: "auto", link: "/dashboard" },
  { key: "referral", title: "Recruit a new member", description: "Earn points for every person who joins with your link.", points: 25, freq: "auto" },
];

const EAT_OFFSET_MS = 3 * 60 * 60 * 1000; // Uganda (East Africa Time) is UTC+3, no daylight saving
const dayKey = (d) => new Date(new Date(d).getTime() + EAT_OFFSET_MS).toISOString().slice(0, 10);
function startOfTodayEAT() {
  const now = Date.now() + EAT_OFFSET_MS;
  return new Date(now - (now % 86400000) - EAT_OFFSET_MS);
}

function profileComplete(m) {
  return Boolean(m.photoPath && m.subCounty && (m.village || m.parish) && m.emergencyName);
}

async function streakFor(memberId) {
  const since = new Date(Date.now() - 120 * 86400000);
  const rows = await prisma.pointTransaction.findMany({
    where: { memberId, reason: "daily_checkin", createdAt: { gte: since } },
    select: { createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  const days = new Set(rows.map(r => dayKey(r.createdAt)));
  let streak = 0;
  let cursor = Date.now();
  if (!days.has(dayKey(cursor))) cursor -= 86400000; // today not yet checked in: count from yesterday
  while (days.has(dayKey(cursor))) { streak++; cursor -= 86400000; }
  return streak;
}

// GET /api/actions: everything the Action Centre screen needs, in one call.
router.get("/", requireAuth, async (req, res, next) => {
  try {
    const m = req.member;
    const today = startOfTodayEAT();
    const [byReason, todayRows, badges, rank, streak, referred] = await Promise.all([
      prisma.pointTransaction.groupBy({ by: ["reason"], where: { memberId: m.id }, _count: { _all: true } }),
      prisma.pointTransaction.findMany({ where: { memberId: m.id, createdAt: { gte: today } }, select: { reason: true } }),
      prisma.memberBadge.findMany({ where: { memberId: m.id }, select: { badgeKey: true, earnedAt: true } }),
      getMemberRank(m.id),
      streakFor(m.id),
      prisma.member.count({ where: { referredById: m.id } }),
    ]);
    const counts = Object.fromEntries(byReason.map(r => [r.reason, r._count._all]));
    const doneToday = new Set(todayRows.map(r => r.reason));

    let code = m.referralCode;
    if (!code) {
      code = generateReferralCode(m.pcNumber);
      await prisma.member.update({ where: { id: m.id }, data: { referralCode: code } });
    }

    const actions = ACTIONS.map(a => {
      const count = counts[a.key] || 0;
      const done = a.freq === "daily" ? doneToday.has(a.key) : a.freq === "once" ? count > 0 : false;
      let available = a.claim && !done;
      if (a.key === "sign_card" && !m.signaturePath) available = false;
      if (a.key === "profile_complete" && !profileComplete(m)) available = false;
      return { key: a.key, title: a.title, description: a.description, points: a.points, freq: a.freq, link: a.link || null, done, available, count };
    });

    const earned = new Map(badges.map(b => [b.badgeKey, b.earnedAt]));
    const points = rank?.points ?? m.points ?? 0;
    const badgeList = Object.entries(BADGES).map(([key, b]) => ({
      key, label: b.label, threshold: b.threshold, earned: earned.has(key), earnedAt: earned.get(key) || null,
    })).sort((a, b) => a.threshold - b.threshold);
    const next = badgeList.find(b => !b.earned && b.threshold > points) || null;

    res.json({
      points, rank: rank?.rank ?? null, total: rank?.total ?? null, streak,
      actions, badges: badgeList, nextBadge: next,
      referral: { code, referred },
    });
  } catch (err) { next(err); }
});

// One claim at a time per member and action, so a double tap cannot award twice.
const inFlight = new Set();

// POST /api/actions/:key/claim
router.post("/:key/claim", requireAuth, async (req, res, next) => {
  const a = ACTIONS.find(x => x.key === req.params.key);
  if (!a || !a.claim) return res.status(404).json({ error: "Unknown action." });
  const m = req.member;
  const lock = m.id + ":" + a.key;
  if (inFlight.has(lock)) return res.status(429).json({ error: "Please wait." });
  inFlight.add(lock);
  try {
    if (a.key === "sign_card" && !m.signaturePath) return res.status(400).json({ error: "Sign your card first." });
    if (a.key === "profile_complete" && !profileComplete(m)) return res.status(400).json({ error: "Your profile is not complete yet." });
    const where = { memberId: m.id, reason: a.key };
    if (a.freq === "daily") where.createdAt = { gte: startOfTodayEAT() };
    const already = await prisma.pointTransaction.findFirst({ where, select: { id: true } });
    if (already) return res.status(409).json({ error: a.freq === "daily" ? "Already done today. Come back tomorrow." : "Already done." });
    const updated = await awardPoints(m.id, a.points, a.key);
    if (!updated) return res.status(500).json({ error: "Could not award points." });
    const streak = a.key === "daily_checkin" ? await streakFor(m.id) : undefined;
    res.json({ ok: true, awarded: a.points, points: updated.points, streak });
  } catch (err) { next(err); } finally { inFlight.delete(lock); }
});

const REASON_LABELS = {
  joined: "Joined PLU", referral: "Recruited a member", event_rsvp: "Event RSVP", event_attended: "Attended an event",
  training_module: "Completed a course", reward_redeemed: "Claimed a prize", admin_award: "Award from PLU",
  ...Object.fromEntries(ACTIONS.map(a => [a.key, a.title])),
};

// GET /api/actions/history: the member's last 30 point changes.
router.get("/history", requireAuth, async (req, res, next) => {
  try {
    const rows = await prisma.pointTransaction.findMany({
      where: { memberId: req.member.id }, orderBy: { createdAt: "desc" }, take: 30,
      select: { id: true, points: true, reason: true, createdAt: true },
    });
    res.json({ history: rows.map(r => ({ ...r, label: REASON_LABELS[r.reason] || r.reason })) });
  } catch (err) { next(err); }
});

export default router;
