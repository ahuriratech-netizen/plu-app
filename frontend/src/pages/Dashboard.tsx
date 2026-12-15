import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, type Variants } from "framer-motion";
import {
  AlertTriangle, ShieldCheck, Search, Printer, Calendar, MapPin, Bell, Award, BookOpen,
  Users, HelpCircle, FileText, Shield, ChevronRight, Clock, CheckCircle2, Zap, Trophy,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useReducedMotion } from "../lib/useReducedMotion";
import { PageHeader } from "../components/ui/PageHeader";
import { MyCard } from "../components/MyCard";
import { getUserRole } from "../components/RoleGuard";
import { PLU } from "../data/plu";

type Ev = { id: string; title: string; description: string; location: string; startAt: string; _count?: { rsvps: number } };
type Note = { id: string; title?: string; body?: string; message?: string; read?: boolean; createdAt: string };

const fmtNum = (n?: number | null) => (typeof n === "number" ? n.toLocaleString("en-US") : "—");
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

function Section({ title, link, children }: { title: string; link?: { to: string; label: string }; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <div className="flex items-center justify-between mb-2 px-1">
        <h2 className="text-sm font-black uppercase tracking-wider text-muted">{title}</h2>
        {link && <Link to={link.to} className="text-xs font-bold text-text underline-offset-2 hover:underline">{link.label}</Link>}
      </div>
      {children}
    </section>
  );
}

const tile = "hover-lift flex flex-col gap-2 p-4 rounded-card border border-border bg-surface text-left min-h-[96px] focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-ink dark:focus-visible:ring-plu-yellow";

/** Member home: card, status, quick actions, events, notifications and live movement figures. */
export default function Dashboard() {
  const member = useAuth((s: any) => s.member);
  const reduced = useReducedMotion();
  const [events, setEvents] = useState<Ev[] | null>(null);
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [points, setPoints] = useState<{ points: number; rank: number | null; total: number | null } | null>(null);
  const [stats, setStats] = useState<{ members: number; districts: number; cases: number } | null>(null);
  const [rsvp, setRsvp] = useState<Record<string, string>>({});

  useEffect(() => {
    // Refresh the stored profile so status changes (e.g. approval) show without signing in again.
    api.get("/dashboard/member").then(r => {
      const p = r.data?.profile;
      if (p) {
        const next = { ...useAuth.getState().member, ...p };
        localStorage.setItem("plu_member", JSON.stringify(next));
        useAuth.setState({ member: next });
      }
    }).catch(() => {});
    api.get("/events").then(r => setEvents((r.data?.events || []).slice(0, 3))).catch(() => setEvents([]));
    api.get("/notifications").then(r => setNotes((r.data?.notifications || []).slice(0, 3))).catch(() => setNotes([]));
    api.get("/points/me").then(r => setPoints(r.data)).catch(() => {});
    api.get("/stats").then(r => setStats(r.data)).catch(() => {});
  }, []);

  async function rsvpTo(ev: Ev) {
    if (!member?.phone) { setRsvp(s => ({ ...s, [ev.id]: "Add a phone number to your account to RSVP." })); return; }
    setRsvp(s => ({ ...s, [ev.id]: "…" }));
    try {
      await api.post(`/events/${ev.id}/rsvp`, { name: member.name, phone: member.phone });
      setRsvp(s => ({ ...s, [ev.id]: "You're registered. See you there!" }));
    } catch (e: any) {
      setRsvp(s => ({ ...s, [ev.id]: e?.response?.status === 409 ? "You're already registered." : "Could not register. Try again." }));
    }
  }

  const isAdmin = ["SUPER_ADMIN", "PARTY_ADMIN"].includes(getUserRole(member));
  const firstName = member?.name?.split(" ")[0] || "member";
  const pending = member?.status && member.status !== "ACTIVE";

  const list: Variants = { hidden: {}, show: { transition: { staggerChildren: reduced ? 0 : 0.06 } } };
  const item: Variants = reduced
    ? { hidden: { opacity: 1 }, show: { opacity: 1 } }
    : { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: "easeOut" } } };

  return (
    <PageHeader title="Home" description="Patriotic League of Uganda">
      <motion.div className="w-full max-w-md mx-auto px-4 pt-4 pb-28 space-y-6" variants={list} initial="hidden" animate="show">

        {/* Greeting */}
        <motion.div variants={item} className="relative overflow-hidden rounded-card bg-plu-ink text-white p-5">
          <img src="/splash/mk-portrait.jpg" alt="" className="absolute inset-0 w-full h-full object-cover object-top opacity-35" />
          <div className="absolute inset-0 bg-gradient-to-r from-plu-ink via-plu-ink/85 to-transparent" />
          <div className="relative">
            <div className="flex items-center gap-2 mb-3">
              <img src="/plu-lion-logo.png" alt="" className="w-8 h-8 rounded-full ring-2 ring-plu-yellow/60" />
              <p className="text-[11px] font-black uppercase tracking-widest text-plu-yellow">{PLU.motto}</p>
            </div>
            <p className="text-sm text-white/80">{greeting()},</p>
            <h2 className="text-2xl font-black leading-tight">{firstName}</h2>
            <p className="mt-2 text-sm text-white/80 max-w-[18rem]">Together we build a united, patriotic and prosperous Uganda.</p>
          </div>
        </motion.div>

        {/* Membership status */}
        {pending ? (
          <motion.div variants={item} role="status" className="flex gap-3 p-4 rounded-card border border-warning/40 bg-warning/10">
            <Clock className="w-5 h-5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold text-text text-sm">Your membership is being reviewed</p>
              <p className="text-xs text-muted mt-0.5">A reviewer is checking your photo and details. You can use the app meanwhile; your card becomes fully valid once approved.</p>
            </div>
          </motion.div>
        ) : member?.status === "ACTIVE" ? (
          <motion.div variants={item} className="flex items-center gap-2 px-4 py-3 rounded-card border border-success/30 bg-success/10 text-sm font-bold text-text">
            <CheckCircle2 className="w-5 h-5 text-success" aria-hidden="true" /> Verified active member
          </motion.div>
        ) : null}

        {/* Card */}
        {member && <motion.div variants={item}><MyCard member={member} variant="hero" /></motion.div>}

        {/* Action Centre */}
        <motion.div variants={item}>
          <Link to="/actions" className="group relative flex items-center gap-4 overflow-hidden rounded-2xl bg-plu-ink p-4 text-white shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-plu-red">
            <span aria-hidden="true" className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-plu-yellow/20 blur-xl motion-safe:group-hover:scale-125 motion-safe:transition-transform motion-safe:duration-500" />
            <span className="relative w-12 h-12 rounded-full bg-plu-yellow text-plu-ink flex items-center justify-center shrink-0 motion-safe:group-hover:rotate-12 motion-safe:transition-transform"><Zap className="w-6 h-6" aria-hidden="true" /></span>
            <span className="relative flex-1 min-w-0">
              <span className="block font-black">Action Centre</span>
              <span className="block text-sm text-white/75">Check in daily, invite friends, climb the leaderboard</span>
            </span>
            <Trophy className="relative w-5 h-5 text-plu-yellow shrink-0" aria-hidden="true" />
          </Link>
        </motion.div>

        {/* Quick actions */}
        <motion.div variants={item}>
          <Section title="Quick actions">
            <div className="grid grid-cols-2 gap-3">
              <Link to="/corruption/report" className={tile + " !bg-plu-red !border-plu-red text-white"}>
                <AlertTriangle className="w-6 h-6" aria-hidden="true" />
                <span className="font-bold text-sm">Report corruption</span>
                <span className="text-xs text-white/85">Anonymous if you choose</span>
              </Link>
              <Link to="/verify" className={tile}>
                <ShieldCheck className="w-6 h-6 text-text" aria-hidden="true" />
                <span className="font-bold text-sm text-text">Verify a member</span>
                <span className="text-xs text-muted">Check a PC number</span>
              </Link>
              <Link to="/corruption/track" className={tile}>
                <Search className="w-6 h-6 text-text" aria-hidden="true" />
                <span className="font-bold text-sm text-text">Track a report</span>
                <span className="text-xs text-muted">Use your tracking code</span>
              </Link>
              <Link to="/settings" className={tile}>
                <Printer className="w-6 h-6 text-text" aria-hidden="true" />
                <span className="font-bold text-sm text-text">My card</span>
                <span className="text-xs text-muted">Print or update details</span>
              </Link>
            </div>
          </Section>
        </motion.div>

        {/* My activity */}
        {points && (
          <motion.div variants={item}>
            <Section title="My activity">
              <div className="flex items-center gap-4 p-4 rounded-card border border-border bg-surface">
                <span className="w-12 h-12 rounded-full bg-plu-yellow/25 flex items-center justify-center"><Award className="w-6 h-6 text-text" aria-hidden="true" /></span>
                <div>
                  <p className="text-2xl font-black text-text tabular-nums">{fmtNum(points.points)} <span className="text-sm font-bold text-muted">points</span></p>
                  {points.rank && points.total ? <p className="text-xs text-muted">Rank {fmtNum(points.rank)} of {fmtNum(points.total)} members</p> : <p className="text-xs text-muted">Earn points by attending events and taking part.</p>}
                </div>
              </div>
            </Section>
          </motion.div>
        )}

        {/* Events */}
        <motion.div variants={item}>
          <Section title="Upcoming events">
            {events === null ? (
              <div className="h-20 rounded-card bg-ink-100 dark:bg-ink-800 motion-safe:animate-pulse" aria-label="Loading events" />
            ) : events.length === 0 ? (
              <p className="p-4 rounded-card border border-border bg-surface text-sm text-muted">No upcoming events right now. Check back soon.</p>
            ) : (
              <ul className="space-y-3">
                {events.map(ev => (
                  <li key={ev.id} className="p-4 rounded-card border border-border bg-surface">
                    <div className="flex gap-3">
                      <div className="w-12 shrink-0 rounded-control bg-plu-yellow text-plu-ink text-center py-1.5">
                        <p className="text-[10px] font-black uppercase">{new Date(ev.startAt).toLocaleDateString("en-GB", { month: "short" })}</p>
                        <p className="text-lg font-black leading-none">{new Date(ev.startAt).getDate()}</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold text-text">{ev.title}</h3>
                        <p className="text-xs text-muted flex flex-wrap gap-x-3 mt-0.5">
                          <span className="inline-flex items-center gap-1"><Calendar className="w-3 h-3" aria-hidden="true" /><time dateTime={ev.startAt}>{fmtDate(ev.startAt)}</time></span>
                          <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" aria-hidden="true" />{ev.location}</span>
                        </p>
                        <p className="text-sm text-muted mt-1 line-clamp-2">{ev.description}</p>
                        <div className="mt-2 flex items-center gap-3">
                          <button type="button" onClick={() => rsvpTo(ev)} disabled={!!rsvp[ev.id] && rsvp[ev.id] !== "Could not register. Try again."}
                            className="px-3 py-1.5 min-h-[36px] rounded-full bg-plu-ink text-white dark:bg-plu-yellow dark:text-plu-ink text-xs font-bold disabled:opacity-60 motion-safe:transition-transform motion-safe:active:scale-95">
                            I'll attend
                          </button>
                          {rsvp[ev.id] && rsvp[ev.id] !== "…" && <span role="status" className="text-xs text-muted">{rsvp[ev.id]}</span>}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </motion.div>

        {/* Notifications */}
        <motion.div variants={item}>
          <Section title="Latest messages" link={{ to: "/notifications", label: "See all" }}>
            {notes === null ? (
              <div className="h-16 rounded-card bg-ink-100 dark:bg-ink-800 motion-safe:animate-pulse" aria-label="Loading messages" />
            ) : notes.length === 0 ? (
              <p className="p-4 rounded-card border border-border bg-surface text-sm text-muted">No messages yet.</p>
            ) : (
              <ul className="rounded-card border border-border bg-surface divide-y divide-border overflow-hidden">
                {notes.map(n => (
                  <li key={n.id}>
                    <Link to="/notifications" className="flex items-start gap-3 p-3 hover:bg-ink-50 dark:hover:bg-ink-800">
                      <Bell className={"w-4 h-4 mt-0.5 shrink-0 " + (n.read ? "text-subtle" : "text-plu-red")} aria-hidden="true" />
                      <span className="min-w-0">
                        <span className={"block text-sm truncate " + (n.read ? "text-muted" : "font-bold text-text")}>{n.title || n.message || n.body}</span>
                        <span className="block text-[11px] text-subtle">{fmtDate(n.createdAt)}{!n.read && " · New"}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </motion.div>

        {/* Movement */}
        <motion.div variants={item}>
          <Section title="The movement">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-card border border-border bg-surface">
                <p className="text-2xl font-black text-text tabular-nums">{fmtNum(PLU.stats.cadres)}+</p>
                <p className="text-xs text-muted">Registered cadres (party figure)</p>
              </div>
              <div className="p-4 rounded-card border border-border bg-surface">
                <p className="text-2xl font-black text-text tabular-nums">{(PLU.stats.endorsements / 1_000_000).toFixed(1)}M</p>
                <p className="text-xs text-muted">Endorsements (party figure)</p>
              </div>
              <div className="p-4 rounded-card border border-border bg-surface">
                <p className="text-2xl font-black text-text tabular-nums">{fmtNum(stats?.members)}</p>
                <p className="text-xs text-muted">Members on PLU Mobi (live)</p>
              </div>
              <div className="p-4 rounded-card border border-border bg-surface">
                <p className="text-2xl font-black text-text tabular-nums">{fmtNum(stats?.districts)}</p>
                <p className="text-xs text-muted">Districts represented (live)</p>
              </div>
            </div>
          </Section>
        </motion.div>

        {/* Explore */}
        <motion.div variants={item}>
          <Section title="Explore" link={{ to: "/more", label: "All pages" }}>
            <ul className="rounded-card border border-border bg-surface divide-y divide-border overflow-hidden">
              {[
                ...(isAdmin ? [{ to: "/admin", label: "Administration", hint: "Members, approvals, analytics", icon: Shield }] : []),
                { to: "/manifesto", label: "Manifesto", hint: "Vision, mission and values", icon: BookOpen },
                { to: "/leadership", label: "Leadership", hint: "Chairman, Central Committee and teams", icon: Users },
                { to: "/corruption/wall", label: "Wall of Justice", hint: "Cases PLU has acted on", icon: FileText },
                { to: "/faq", label: "Help & questions", hint: "How the app works", icon: HelpCircle },
              ].map(l => (
                <li key={l.to}>
                  <Link to={l.to} className="flex items-center gap-3 p-4 min-h-[56px] hover:bg-ink-50 dark:hover:bg-ink-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-plu-ink dark:focus-visible:ring-plu-yellow">
                    <l.icon className="w-5 h-5 text-text shrink-0" aria-hidden="true" />
                    <span className="flex-1"><span className="block text-sm font-semibold text-text">{l.label}</span><span className="block text-xs text-muted">{l.hint}</span></span>
                    <ChevronRight className="w-4 h-4 text-subtle" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        </motion.div>
      </motion.div>
    </PageHeader>
  );
}
