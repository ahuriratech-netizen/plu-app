import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "framer-motion";
import { toast } from "sonner";
import {
  Award, BookOpen, CalendarCheck, Check, ChevronRight, Copy, Crown, Flame, Gift, History, Lock, Medal,
  MessageCircle, PenLine, RefreshCw, Share2, Star, Trophy, UserCheck, UserPlus, Users, Zap,
} from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useStagger } from "../lib/motion";

/**
 * Action Centre: the engagement hub. Members earn points for real party actions,
 * keep a daily streak, unlock badges, climb leaderboards, invite friends and
 * claim prizes. Modelled on the points-for-action approach of US campaign apps,
 * in PLU colours and for PLU's own activities.
 */

type Action = { key: string; title: string; description: string; points: number; freq: "once" | "daily" | "auto"; link: string | null; done: boolean; available: boolean; count: number };
type Badge = { key: string; label: string; threshold: number; earned: boolean; earnedAt: string | null };
type Summary = { points: number; rank: number | null; total: number | null; streak: number; actions: Action[]; badges: Badge[]; nextBadge: Badge | null; referral: { code: string; referred: number } };
type Leader = { rank: number; name: string; district: string | null; region: string | null; points: number; isMe: boolean };
type Reward = { id: string; name: string; pointsCost: number; description: string | null };
type Tab = "actions" | "leaders" | "prizes";

const ACTION_ICONS: Record<string, React.ElementType> = {
  daily_checkin: CalendarCheck, share_invite: Share2, sign_card: PenLine, profile_complete: UserCheck,
  read_manifesto: BookOpen, meet_leaders: Users, event_rsvp: CalendarCheck, referral: UserPlus,
};
const BADGE_ICONS: Record<string, React.ElementType> = {
  founding_member: Star, recruiter: UserPlus, event_enthusiast: CalendarCheck, corruption_fighter: Award, gold_member: Medal, platinum_member: Crown,
};

const errMsg = (e: any, fb: string) => e?.response?.data?.error || fb;
const fmt = (n: number) => n.toLocaleString("en-GB");

/** Number that counts up smoothly when it changes (instantly with reduced motion). */
function CountUp({ value, reduced }: { value: number; reduced: boolean }) {
  const mv = useMotionValue(reduced ? value : 0);
  const text = useTransform(mv, v => fmt(Math.round(v)));
  useEffect(() => {
    if (reduced) { mv.set(value); return; }
    const c = animate(mv, value, { duration: 0.9, ease: "easeOut" });
    return () => c.stop();
  }, [value, reduced, mv]);
  return <motion.span>{text}</motion.span>;
}

function inviteLink(code: string) {
  return `${window.location.origin}/register?ref=${encodeURIComponent(code)}`;
}
function inviteText(code: string) {
  return `Join me in the Patriotic League of Uganda (PLU). Register on PLU Mobi with my invite link: ${inviteLink(code)}`;
}

export default function Actions() {
  const member = useAuth((s: any) => s.member);
  const { list, item, reduced } = useStagger(0.06);
  const [tab, setTab] = useState<Tab>("actions");
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [gain, setGain] = useState<{ id: number; pts: number } | null>(null);

  const load = useCallback(async () => {
    setError("");
    try { const r = await api.get("/actions"); setData(r.data); }
    catch (e: any) {
      setError(e?.response?.status === 404
        ? "The Action Centre opens as soon as the PLU server is updated. Please check again soon."
        : errMsg(e, "Could not load the Action Centre. Check your connection and try again."));
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function claim(key: string, silent = false) {
    setBusy(key);
    try {
      const r = await api.post(`/actions/${key}/claim`);
      setGain({ id: Date.now(), pts: r.data.awarded });
      if (!silent) toast.success(`+${r.data.awarded} points${r.data.streak ? ` · ${r.data.streak}-day streak` : ""}`);
      await load();
    } catch (e: any) {
      if (!silent || e?.response?.status !== 409) toast.error(errMsg(e, "Could not record this action."));
    } finally { setBusy(null); }
  }

  async function share() {
    if (!data) return;
    const text = inviteText(data.referral.code);
    try {
      if (navigator.share) await navigator.share({ title: "Join PLU", text });
      else window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
      void claim("share_invite", true);
    } catch { /* share sheet closed */ }
  }
  function whatsapp() {
    if (!data) return;
    window.open("https://wa.me/?text=" + encodeURIComponent(inviteText(data.referral.code)), "_blank", "noopener");
    void claim("share_invite", true);
  }
  async function copy() {
    if (!data) return;
    try { await navigator.clipboard.writeText(inviteLink(data.referral.code)); toast.success("Invite link copied."); }
    catch { toast.error("Could not copy. Long-press the link to copy it."); }
  }

  const firstName = member?.name?.split(" ")[0] || "member";
  const checkin = data?.actions.find(a => a.key === "daily_checkin");
  const progress = useMemo(() => {
    if (!data?.nextBadge) return 1;
    const prev = [...data.badges].filter(b => b.threshold <= data.points).pop()?.threshold ?? 0;
    return Math.min(1, Math.max(0, (data.points - prev) / Math.max(1, data.nextBadge.threshold - prev)));
  }, [data]);

  return (
    <PageHeader title="Action Centre" description="Earn points, climb the ranks, win prizes">
      <motion.div variants={list} initial="hidden" animate="show" className="w-full max-w-md mx-auto px-4 pt-4 pb-32 space-y-5">

        {/* Score hero */}
        <motion.section variants={item} aria-label="Your score" className="relative overflow-hidden rounded-2xl bg-plu-ink text-white p-5 shadow-xl">
          <div aria-hidden="true" className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-plu-yellow/15 blur-2xl" />
          <div aria-hidden="true" className="absolute -left-8 bottom-0 w-32 h-32 rounded-full bg-plu-red/20 blur-2xl" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-plu-yellow">Keep going, {firstName}</p>
              <p className="mt-1 text-5xl font-black tabular-nums leading-none">{data ? <CountUp value={data.points} reduced={reduced} /> : "–"}</p>
              <p className="text-sm text-white/70 mt-1">points</p>
            </div>
            <div className="text-right space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-bold">
                <Trophy className="w-4 h-4 text-plu-yellow" aria-hidden="true" />
                {data?.rank ? <>#{fmt(data.rank)}<span className="text-white/60 font-semibold">{data.total ? ` of ${fmt(data.total)}` : ""}</span></> : "Unranked"}
              </div>
              <div className="flex justify-end">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-plu-red px-3 py-1.5 text-sm font-black" aria-label={`${data?.streak ?? 0} day streak`}>
                  <Flame className={"w-4 h-4 " + (data?.streak ? "motion-safe:animate-pulse" : "")} aria-hidden="true" /> {data?.streak ?? 0}-day streak
                </div>
              </div>
            </div>
          </div>
          {data?.nextBadge && (
            <div className="relative mt-5">
              <div className="flex justify-between text-xs font-semibold text-white/70 mb-1.5">
                <span>Next badge: <b className="text-white">{data.nextBadge.label}</b></span>
                <span>{fmt(data.nextBadge.threshold - data.points)} to go</span>
              </div>
              <div className="h-2.5 rounded-full bg-white/15 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Progress to next badge">
                <motion.div className="h-full rounded-full bg-gradient-to-r from-plu-yellow to-[#FFB800]" initial={{ width: 0 }} animate={{ width: `${progress * 100}%` }} transition={{ duration: reduced ? 0 : 1, ease: "easeOut" }} />
              </div>
            </div>
          )}
          {checkin && (
            <button type="button" onClick={() => claim("daily_checkin")} disabled={!checkin.available || busy === "daily_checkin"}
              className={"relative mt-5 w-full inline-flex items-center justify-center gap-2 min-h-[52px] rounded-xl font-black text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-plu-ink focus-visible:ring-plu-yellow motion-safe:transition-transform motion-safe:active:scale-[0.97] " +
                (checkin.available ? "bg-plu-yellow text-plu-ink shadow-[0_6px_20px_rgba(255,212,0,0.35)]" : "bg-white/10 text-white/70")}>
              {checkin.available ? <><Zap className="w-5 h-5" aria-hidden="true" /> Check in today · +{checkin.points}</> : <><Check className="w-5 h-5" aria-hidden="true" /> Checked in today · back tomorrow</>}
            </button>
          )}
          <AnimatePresence>
            {gain && (
              <motion.span key={gain.id} aria-hidden="true" initial={{ opacity: 0, y: 0, scale: 0.8 }} animate={{ opacity: [0, 1, 1, 0], y: -60, scale: 1.2 }} exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0.01 : 1.2 }} onAnimationComplete={() => setGain(null)}
                className="pointer-events-none absolute left-1/2 bottom-16 -translate-x-1/2 text-3xl font-black text-plu-yellow drop-shadow">+{gain.pts}</motion.span>
            )}
          </AnimatePresence>
        </motion.section>

        {error && (
          <motion.div variants={item} role="alert" className="rounded-xl border border-border bg-surface p-4 text-sm">
            <p className="text-text">{error}</p>
            <button type="button" onClick={load} className="mt-3 inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-plu-ink text-plu-yellow font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-red">
              <RefreshCw className="w-4 h-4" aria-hidden="true" /> Try again
            </button>
          </motion.div>
        )}

        {/* Tabs */}
        <motion.div variants={item} role="tablist" aria-label="Action Centre sections" className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-surface border border-border">
          {([["actions", "Missions", Zap], ["leaders", "Leaders", Trophy], ["prizes", "Prizes", Gift]] as const).map(([k, label, Icon]) => (
            <button key={k} role="tab" type="button" aria-selected={tab === k} aria-controls={"panel-" + k} id={"tab-" + k} onClick={() => setTab(k)}
              className={"relative flex items-center justify-center gap-1.5 min-h-[44px] rounded-lg text-sm font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-red " + (tab === k ? "text-plu-ink" : "text-muted")}>
              {tab === k && <motion.span layoutId="actions-tab" className="absolute inset-0 rounded-lg bg-plu-yellow" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
              <Icon className="relative w-4 h-4" aria-hidden="true" /><span className="relative">{label}</span>
            </button>
          ))}
        </motion.div>

        <AnimatePresence mode="wait">
          <motion.div key={tab} id={"panel-" + tab} role="tabpanel" aria-labelledby={"tab-" + tab}
            initial={{ opacity: 0, y: reduced ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.2 }}>
            {tab === "actions" && <Missions data={data} busy={busy} claim={claim} share={share} whatsapp={whatsapp} copy={copy} />}
            {tab === "leaders" && <Leaders />}
            {tab === "prizes" && <Prizes points={data?.points ?? 0} onClaimed={load} />}
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </PageHeader>
  );
}

function Missions({ data, busy, claim, share, whatsapp, copy }: {
  data: Summary | null; busy: string | null; claim: (k: string) => void; share: () => void; whatsapp: () => void; copy: () => void;
}) {
  const { list, item } = useStagger(0.05);
  const [showHistory, setShowHistory] = useState(false);
  if (!data) return <div className="space-y-3" aria-busy="true">{[0, 1, 2, 3].map(i => <div key={i} className="h-20 rounded-xl bg-surface border border-border motion-safe:animate-pulse" />)}</div>;
  const missions = data.actions.filter(a => a.key !== "daily_checkin");
  return (
    <motion.div variants={list} initial="hidden" animate="show" className="space-y-6">
      {/* Invite */}
      <motion.section variants={item} aria-labelledby="h-invite" className="rounded-2xl border-2 border-plu-yellow bg-surface p-4">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-full bg-plu-yellow text-plu-ink flex items-center justify-center shrink-0"><UserPlus className="w-5 h-5" aria-hidden="true" /></span>
          <div className="flex-1 min-w-0">
            <h2 id="h-invite" className="font-black text-text">Invite friends to PLU</h2>
            <p className="text-sm text-muted">+25 points for every person who joins with your link.</p>
          </div>
          <div className="text-right shrink-0"><p className="text-2xl font-black text-plu-red tabular-nums">{data.referral.referred}</p><p className="text-[11px] font-bold uppercase tracking-wider text-muted">joined</p></div>
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-surface-alt px-3 py-2">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">Your code</span>
          <span className="flex-1 font-mono font-black text-text tracking-wider truncate">{data.referral.code}</span>
          <button type="button" onClick={copy} aria-label="Copy invite link" className="p-2 -mr-1 rounded-lg hover:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-red"><Copy className="w-4 h-4" /></button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={whatsapp} className="inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-[#25D366] text-[#0B2E13] font-black motion-safe:active:scale-95 motion-safe:transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-plu-red">
            <MessageCircle className="w-5 h-5" aria-hidden="true" /> WhatsApp
          </button>
          <button type="button" onClick={share} className="inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-plu-ink text-plu-yellow dark:bg-plu-yellow dark:text-plu-ink font-black motion-safe:active:scale-95 motion-safe:transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-plu-red">
            <Share2 className="w-5 h-5" aria-hidden="true" /> Share
          </button>
        </div>
      </motion.section>

      {/* Missions */}
      <section aria-labelledby="h-missions">
        <h2 id="h-missions" className="text-xs font-bold text-muted uppercase tracking-wider mb-2 px-1">Missions</h2>
        <ul className="space-y-2">
          {missions.map(a => {
            const Icon = ACTION_ICONS[a.key] || Zap;
            const repeat = a.freq === "auto";
            return (
              <motion.li variants={item} key={a.key} className={"flex items-center gap-3 rounded-xl border bg-surface p-3 " + (a.done ? "border-border opacity-80" : "border-border")}>
                <span className={"w-10 h-10 rounded-full flex items-center justify-center shrink-0 " + (a.done ? "bg-success/15 text-success" : "bg-plu-ink text-plu-yellow dark:bg-plu-yellow dark:text-plu-ink")}>
                  {a.done ? <Check className="w-5 h-5" aria-hidden="true" /> : <Icon className="w-5 h-5" aria-hidden="true" />}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm text-text">{a.title}</p>
                  <p className="text-xs text-muted">{a.description}{repeat && a.count > 0 ? ` · done ${a.count}×` : ""}</p>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-1">
                  <span className="rounded-full bg-plu-yellow/20 text-text px-2 py-0.5 text-xs font-black">+{a.points}{a.freq === "daily" ? "/day" : repeat ? " each" : ""}</span>
                  {a.done ? <span className="text-[11px] font-bold text-success">{a.freq === "daily" ? "Done today" : "Done"}</span>
                    : a.key === "share_invite" ? <button type="button" onClick={whatsapp} className="text-xs font-bold text-plu-red underline-offset-2 hover:underline min-h-[32px]">Share now</button>
                    : a.available ? <button type="button" onClick={() => claim(a.key)} disabled={busy === a.key} className="text-xs font-black px-3 min-h-[32px] rounded-full bg-plu-red text-white motion-safe:active:scale-95 disabled:opacity-60">{busy === a.key ? "…" : "Claim"}</button>
                    : a.link ? <Link to={a.link} className="inline-flex items-center text-xs font-bold text-plu-red min-h-[32px]">Go <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" /></Link>
                    : null}
                </div>
              </motion.li>
            );
          })}
        </ul>
        <p className="mt-2 px-1 text-xs text-muted">Visit a page, then come back and tap Claim. Recruiting and events are counted automatically.</p>
      </section>

      {/* Badges */}
      <section aria-labelledby="h-badges">
        <h2 id="h-badges" className="text-xs font-bold text-muted uppercase tracking-wider mb-2 px-1">Badges</h2>
        <ul className="grid grid-cols-3 gap-2">
          {data.badges.map((b, i) => {
            const Icon = BADGE_ICONS[b.key] || Award;
            return (
              <motion.li key={b.key} variants={item} whileHover={b.earned ? { y: -3 } : undefined}
                className={"rounded-xl border p-3 text-center " + (b.earned ? "border-plu-yellow bg-plu-yellow/10" : "border-border bg-surface")}>
                <motion.span initial={b.earned ? { rotate: -20, scale: 0.6 } : false} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.1 * i }}
                  className={"mx-auto w-12 h-12 rounded-full flex items-center justify-center " + (b.earned ? "bg-gradient-to-br from-plu-yellow to-[#E0A800] text-plu-ink shadow-md" : "bg-surface-alt text-muted")}>
                  {b.earned ? <Icon className="w-6 h-6" aria-hidden="true" /> : <Lock className="w-5 h-5" aria-hidden="true" />}
                </motion.span>
                <p className="mt-2 text-xs font-bold text-text leading-tight">{b.label}</p>
                <p className="text-[11px] text-muted">{b.earned ? "Unlocked" : `${fmt(b.threshold)} pts`}</p>
              </motion.li>
            );
          })}
        </ul>
      </section>

      {/* History */}
      <section aria-labelledby="h-history">
        <button type="button" onClick={() => setShowHistory(s => !s)} aria-expanded={showHistory}
          className="w-full flex items-center gap-2 px-1 min-h-[44px] text-sm font-bold text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-red rounded">
          <History className="w-4 h-4" aria-hidden="true" /><span id="h-history" className="flex-1 text-left">Points history</span>
          <ChevronRight className={"w-4 h-4 motion-safe:transition-transform " + (showHistory ? "rotate-90" : "")} aria-hidden="true" />
        </button>
        {showHistory && <PointsHistory />}
      </section>
    </motion.div>
  );
}

function PointsHistory() {
  const [rows, setRows] = useState<{ id: string; points: number; label: string; createdAt: string }[] | null>(null);
  useEffect(() => { api.get("/actions/history").then(r => setRows(r.data.history || [])).catch(() => setRows([])); }, []);
  if (!rows) return <div className="h-24 rounded-xl bg-surface border border-border motion-safe:animate-pulse" />;
  if (!rows.length) return <p className="px-1 text-sm text-muted">No points yet. Start with today's check-in.</p>;
  return (
    <ul className="rounded-xl border border-border bg-surface divide-y divide-border">
      {rows.map(r => (
        <li key={r.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
          <span className="flex-1 text-text">{r.label}</span>
          <span className="text-xs text-muted">{new Date(r.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
          <span className={"w-14 text-right font-black tabular-nums " + (r.points < 0 ? "text-plu-red" : "text-success")}>{r.points > 0 ? "+" : ""}{r.points}</span>
        </li>
      ))}
    </ul>
  );
}

function Leaders() {
  const { list, item } = useStagger(0.04);
  const [period, setPeriod] = useState<"weekly" | "monthly" | "all">("weekly");
  const [level, setLevel] = useState<"national" | "region" | "district">("national");
  const [rows, setRows] = useState<Leader[] | null>(null);
  const [area, setArea] = useState<string | null>(null);
  const [me, setMe] = useState<{ rank: number; points: number } | null>(null);
  const [districts, setDistricts] = useState<{ rank: number; district: string; points: number; members: number }[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    setRows(null); setError("");
    api.get("/leaderboard", { params: { period, level } })
      .then(r => { setRows(r.data.leaders || []); setArea(r.data.area); setMe(r.data.me); })
      .catch(e => { setRows([]); setError(errMsg(e, "Could not load the leaderboard.")); });
  }, [period, level]);
  useEffect(() => { api.get("/leaderboard/districts").then(r => setDistricts(r.data.districts || [])).catch(() => {}); }, []);

  const seg = (on: boolean) => "flex-1 min-h-[40px] rounded-lg text-xs font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-red " + (on ? "bg-plu-ink text-plu-yellow dark:bg-plu-yellow dark:text-plu-ink" : "text-muted");
  const medal = ["bg-plu-yellow text-plu-ink", "bg-gray-300 text-plu-ink", "bg-[#CD7F32] text-white"];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex gap-1 p-1 rounded-xl bg-surface border border-border" role="group" aria-label="Time period">
          {([["weekly", "This week"], ["monthly", "This month"], ["all", "All time"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={period === k} onClick={() => setPeriod(k)} className={seg(period === k)}>{l}</button>)}
        </div>
        <div className="flex gap-1 p-1 rounded-xl bg-surface border border-border" role="group" aria-label="Area">
          {([["national", "Uganda"], ["region", "My region"], ["district", "My district"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={level === k} onClick={() => setLevel(k)} className={seg(level === k)}>{l}</button>)}
        </div>
      </div>
      {me && <p className="text-sm text-text px-1">Your position: <b className="text-plu-red">#{fmt(me.rank)}</b> with <b>{fmt(me.points)}</b> points{area ? ` in ${area}` : ""}.</p>}
      {error && <p role="alert" className="text-sm text-error px-1">{error}</p>}
      {!rows ? <div className="space-y-2" aria-busy="true">{[0, 1, 2, 3, 4].map(i => <div key={i} className="h-14 rounded-xl bg-surface border border-border motion-safe:animate-pulse" />)}</div>
        : !rows.length && !error ? <p className="text-sm text-muted px-1">No points recorded here yet. Be the first on the board!</p>
        : (
          <motion.ol variants={list} initial="hidden" animate="show" className="space-y-2" aria-label="Leaderboard">
            {rows.map(r => (
              <motion.li variants={item} key={r.rank + r.name} className={"flex items-center gap-3 rounded-xl border p-3 " + (r.isMe ? "border-plu-red bg-plu-red/5" : "border-border bg-surface")}>
                <span className={"w-9 h-9 rounded-full flex items-center justify-center font-black text-sm shrink-0 " + (r.rank <= 3 ? medal[r.rank - 1] : "bg-surface-alt text-text")}>
                  {r.rank === 1 ? <Crown className="w-4 h-4" aria-label="1st" /> : r.rank}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm text-text truncate">{r.name}{r.isMe && <span className="ml-2 text-[11px] font-black uppercase text-plu-red">You</span>}</p>
                  <p className="text-xs text-muted truncate">{[r.district, r.region].filter(Boolean).join(", ") || "Uganda"}</p>
                </div>
                <span className="font-black tabular-nums text-text">{fmt(r.points)}</span>
              </motion.li>
            ))}
          </motion.ol>
        )}

      {districts.length > 0 && (
        <section aria-labelledby="h-race" className="pt-2">
          <h2 id="h-race" className="text-xs font-bold text-muted uppercase tracking-wider mb-2 px-1">District race</h2>
          <ol className="rounded-xl border border-border bg-surface p-3 space-y-2.5">
            {districts.slice(0, 8).map(d => (
              <li key={d.district} className="text-sm">
                <div className="flex justify-between gap-2"><span className="font-bold text-text truncate">{d.rank}. {d.district}</span><span className="tabular-nums text-muted shrink-0">{fmt(d.points)} pts · {fmt(d.members)} members</span></div>
                <div className="mt-1 h-2 rounded-full bg-surface-alt overflow-hidden">
                  <motion.div className="h-full rounded-full bg-plu-red" initial={{ width: 0 }} animate={{ width: `${(d.points / Math.max(1, districts[0]!.points)) * 100}%` }} transition={{ duration: 0.8, ease: "easeOut" }} />
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function Prizes({ points, onClaimed }: { points: number; onClaimed: () => void }) {
  const { list, item } = useStagger(0.05);
  const [rewards, setRewards] = useState<Reward[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { api.get("/rewards").then(r => setRewards(r.data.rewards || [])).catch(() => setRewards([])); }, []);

  async function redeem(r: Reward) {
    if (!window.confirm(`Claim "${r.name}" for ${fmt(r.pointsCost)} points? The points will be spent.`)) return;
    setBusy(r.id);
    try { const res = await api.post(`/rewards/redeem/${r.id}`); toast.success(res.data.message || "Prize claimed."); onClaimed(); }
    catch (e) { toast.error(errMsg(e, "Could not claim this prize.")); }
    finally { setBusy(null); }
  }

  if (!rewards) return <div className="space-y-2" aria-busy="true">{[0, 1, 2].map(i => <div key={i} className="h-24 rounded-xl bg-surface border border-border motion-safe:animate-pulse" />)}</div>;
  if (!rewards.length) return (
    <div className="rounded-2xl border-2 border-dashed border-border bg-surface p-6 text-center">
      <Gift className="mx-auto w-10 h-10 text-plu-yellow" aria-hidden="true" />
      <p className="mt-2 font-black text-text">Prizes are coming soon</p>
      <p className="mt-1 text-sm text-muted">Keep earning points. PLU will announce prizes such as party merchandise and seats at leadership events.</p>
    </div>
  );
  return (
    <motion.ul variants={list} initial="hidden" animate="show" className="space-y-3">
      {rewards.map(r => {
        const pct = Math.min(1, points / Math.max(1, r.pointsCost));
        const can = points >= r.pointsCost;
        return (
          <motion.li variants={item} key={r.id} className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-start gap-3">
              <span className="w-11 h-11 rounded-xl bg-plu-yellow/20 text-plu-ink dark:text-plu-yellow flex items-center justify-center shrink-0"><Gift className="w-5 h-5" aria-hidden="true" /></span>
              <div className="flex-1 min-w-0">
                <p className="font-black text-text">{r.name}</p>
                {r.description && <p className="text-sm text-muted">{r.description}</p>}
              </div>
              <span className="font-black text-plu-red tabular-nums shrink-0">{fmt(r.pointsCost)}</span>
            </div>
            <div className="mt-3 h-2 rounded-full bg-surface-alt overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)} aria-label={`Progress to ${r.name}`}>
              <motion.div className="h-full rounded-full bg-plu-yellow" initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} transition={{ duration: 0.8 }} />
            </div>
            <button type="button" disabled={!can || busy === r.id} onClick={() => redeem(r)}
              className="mt-3 w-full min-h-[44px] rounded-xl font-black text-sm bg-plu-ink text-plu-yellow dark:bg-plu-yellow dark:text-plu-ink disabled:bg-surface-alt disabled:text-muted motion-safe:active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-red">
              {can ? (busy === r.id ? "Claiming…" : "Claim prize") : `${fmt(r.pointsCost - points)} more points needed`}
            </button>
          </motion.li>
        );
      })}
    </motion.ul>
  );
}
