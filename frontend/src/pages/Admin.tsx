import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Users, UserPlus, MapPin, Activity, Camera, FileWarning, UserCog, BarChart3, Bell, CalendarDays,
  Upload, Search, X, ChevronRight, ShieldCheck, RefreshCw,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useStagger } from "../lib/motion";
import { PageHeader } from "../components/ui/PageHeader";
import { PLUCard } from "../components/PLUCard";
import { Alert } from "../components/ui/Alert";
import { SkeletonList } from "../components/ui/Skeleton";
import { getUserRole } from "../components/RoleGuard";

type Stats = {
  totalMembers: number; newInPeriod: number; activeRegions: number; pendingReviews: number;
  recentlyActive?: { active: number; inactive: number };
  byRegion?: { region: string; count: number }[];
  registrationsSeries?: { bucket: string; count: number }[];
  corruption?: { total: number; byStage?: { stage: string; count: number }[] };
};

const fmt = (n?: number | null) => (typeof n === "number" ? n.toLocaleString("en-US") : "—");
const ROLE_LABEL: Record<string, string> = { SUPER_ADMIN: "Super Admin", PARTY_ADMIN: "Party Admin", REVIEWER: "Reviewer" };

const TOOLS = [
  { label: "Review queue", hint: "Approve member photos", path: "/staff/review-queue", icon: Camera },
  { label: "Officers", hint: "Add and edit officers", path: "/admin/officers", icon: UserCog },
  { label: "Analytics", hint: "Growth and regions", path: "/admin/analytics", icon: BarChart3 },
  { label: "Events", hint: "Create and manage events", path: "/admin/events", icon: CalendarDays },
  { label: "Activity log", hint: "Recent system actions", path: "/admin/alerts", icon: Bell },
  { label: "Bulk import", hint: "Add many members at once", path: "/admin/bulk-import", icon: Upload },
];

/** Horizontal single-series bars with direct value labels. */
function Bars({ rows, label }: { rows: { name: string; count: number }[]; label: string }) {
  const max = Math.max(1, ...rows.map(r => r.count));
  return (
    <ul aria-label={label} className="space-y-2">
      {rows.map(r => (
        <li key={r.name} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-2 text-xs" title={`${r.name}: ${fmt(r.count)}`}>
          <span className="truncate text-muted">{r.name}</span>
          <span className="h-3 rounded-r bg-ink-100 dark:bg-ink-800 overflow-hidden">
            <motion.span className="block h-full rounded-r bg-plu-ink dark:bg-plu-yellow origin-left"
              initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.6, ease: "easeOut" }}
              style={{ width: `${(r.count / max) * 100}%` }} />
          </span>
          <span className="text-right font-bold text-text tabular-nums">{fmt(r.count)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Admin home: what needs attention, key numbers, growth, tools and the member list. */
export default function Admin() {
  const me = useAuth((s: any) => s.member);
  const { list, item } = useStagger();
  const [stats, setStats] = useState<Stats | null>(null);
  const [members, setMembers] = useState<any[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    setError("");
    Promise.all([api.get("/admin/stats?period=1m"), api.get("/admin/users?limit=100")])
      .then(([s, u]) => { setStats(s.data); setMembers(Array.isArray(u.data?.users) ? u.data.users : []); })
      .catch((e: any) => {
        setError(e?.response?.status === 403 ? "Your account does not have administrator access." : e?.response?.data?.error || "Could not load admin data.");
        setMembers(m => m ?? []);
      });
  }, [reload]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!members) return [];
    return s ? members.filter(m => [m.name, m.pcNumber, m.phone, m.location].some(v => String(v || "").toLowerCase().includes(s))) : members;
  }, [members, q]);

  const received = stats?.corruption?.byStage?.find(s => s.stage === "RECEIVED")?.count ?? 0;
  const role = ROLE_LABEL[getUserRole(me)] || "Administrator";

  return (
    <PageHeader title="Admin" description="PLU command centre" variant="admin">
      <motion.div className="w-full max-w-md md:max-w-3xl mx-auto px-4 pt-4 pb-28 space-y-6" variants={list} initial="hidden" animate="show">

        {/* Header band */}
        <motion.div variants={item} className="relative overflow-hidden rounded-card bg-plu-ink text-white p-5">
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 flex h-1.5"><span className="flex-1 bg-plu-ink" /><span className="flex-1 bg-plu-yellow" /><span className="flex-1 bg-plu-red" /></div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-plu-yellow shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[11px] font-black uppercase tracking-widest text-plu-yellow">{role}</p>
              <h2 className="text-xl font-black truncate">{me?.name || "Administrator"}</h2>
            </div>
            <button type="button" onClick={() => { setStats(null); setReload(r => r + 1); }} aria-label="Refresh figures"
              className="ml-auto w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow">
              <RefreshCw className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </motion.div>

        {error && <motion.div variants={item}><Alert tone="error" title="Something went wrong">{error}</Alert></motion.div>}

        {/* Needs attention */}
        <motion.section variants={item} aria-labelledby="attn">
          <h2 id="attn" className="text-sm font-black uppercase tracking-wider text-muted mb-2 px-1">Needs attention</h2>
          <div className="grid grid-cols-2 gap-3">
            <Link to="/staff/review-queue" className="hover-lift p-4 rounded-card border-2 border-plu-yellow bg-plu-yellow/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-ink">
              <Camera className="w-5 h-5 text-text" aria-hidden="true" />
              <p className="mt-2 text-2xl font-black text-text tabular-nums">{stats ? fmt(stats.pendingReviews) : "…"}</p>
              <p className="text-xs font-semibold text-text">Members awaiting review</p>
            </Link>
            <Link to="/staff/dash" className="hover-lift p-4 rounded-card border-2 border-plu-red/60 bg-plu-red/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-red">
              <FileWarning className="w-5 h-5 text-plu-red" aria-hidden="true" />
              <p className="mt-2 text-2xl font-black text-text tabular-nums">{stats ? fmt(received) : "…"}</p>
              <p className="text-xs font-semibold text-text">New corruption reports</p>
            </Link>
          </div>
        </motion.section>

        {/* Key numbers */}
        <motion.section variants={item} aria-labelledby="kpi">
          <h2 id="kpi" className="text-sm font-black uppercase tracking-wider text-muted mb-2 px-1">Key numbers</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { k: "Total members", v: stats?.totalMembers, icon: Users },
              { k: "New this month", v: stats?.newInPeriod, icon: UserPlus },
              { k: "Active regions", v: stats?.activeRegions, icon: MapPin },
              { k: "Recently active", v: stats?.recentlyActive?.active, icon: Activity },
            ].map(t => (
              <div key={t.k} className="p-4 rounded-card border border-border bg-surface">
                <t.icon className="w-5 h-5 text-plu-red" aria-hidden="true" />
                <p className="mt-2 text-2xl font-black text-text tabular-nums">{stats ? fmt(t.v) : <span className="inline-block w-12 h-6 rounded bg-surface-alt motion-safe:animate-pulse" aria-label="Loading" />}</p>
                <p className="text-xs text-muted">{t.k}</p>
              </div>
            ))}
          </div>
        </motion.section>

        {/* Growth */}
        {stats && (stats.registrationsSeries?.length || stats.byRegion?.length) ? (
          <motion.section variants={item} aria-labelledby="growth" className="grid md:grid-cols-2 gap-3">
            <h2 id="growth" className="sr-only">Growth</h2>
            {!!stats.registrationsSeries?.length && (
              <div className="p-4 rounded-card border border-border bg-surface">
                <h3 className="text-sm font-bold text-text mb-3">Registrations, last month</h3>
                <Bars label="Registrations per week" rows={stats.registrationsSeries.map(r => ({ name: r.bucket, count: r.count }))} />
              </div>
            )}
            {!!stats.byRegion?.length && (
              <div className="p-4 rounded-card border border-border bg-surface">
                <h3 className="text-sm font-bold text-text mb-3">New members by region</h3>
                <Bars label="New members by region" rows={stats.byRegion.slice(0, 6).map(r => ({ name: r.region, count: r.count }))} />
              </div>
            )}
          </motion.section>
        ) : null}

        {/* Tools */}
        <motion.section variants={item} aria-labelledby="tools">
          <h2 id="tools" className="text-sm font-black uppercase tracking-wider text-muted mb-2 px-1">Management</h2>
          <ul className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {TOOLS.map(t => (
              <li key={t.path}>
                <Link to={t.path} className="hover-lift group flex flex-col gap-2 h-full p-4 rounded-card border border-border bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-ink dark:focus-visible:ring-plu-yellow">
                  <span className="w-10 h-10 rounded-control bg-plu-ink text-plu-yellow flex items-center justify-center motion-safe:transition-transform motion-safe:group-hover:scale-110">
                    <t.icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-bold text-text">{t.label}</span>
                  <span className="text-xs text-muted">{t.hint}</span>
                </Link>
              </li>
            ))}
          </ul>
        </motion.section>

        {/* Members */}
        <motion.section variants={item} aria-labelledby="mem" className="rounded-card border border-border bg-surface overflow-hidden">
          <div className="flex items-center justify-between p-4 pb-2">
            <h2 id="mem" className="text-sm font-bold text-text">Members</h2>
            <Link to="/members" className="text-xs font-bold text-text inline-flex items-center gap-1 hover:underline">Full directory <ChevronRight className="w-3 h-3" aria-hidden="true" /></Link>
          </div>
          <div className="px-4 pb-3">
            <div className="relative">
              <Search className="w-4 h-4 text-subtle absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input type="search" value={q} onChange={e => setQ(e.target.value)} aria-label="Search members by name, PC number, phone or district"
                placeholder="Search name, PC number, phone…" className="w-full h-11 pl-9 pr-10 rounded-control bg-surface border border-border text-text text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-ink dark:focus-visible:ring-plu-yellow" />
              {q && <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-muted"><X className="w-4 h-4" aria-hidden="true" /></button>}
            </div>
          </div>
          <div className="px-4 pb-4 space-y-2">
            {members === null ? <SkeletonList rows={4} label="Loading members" />
              : filtered.length === 0 ? <p className="py-6 text-center text-sm text-muted">{q ? `No members match "${q}".` : "No members registered yet."}</p>
              : filtered.slice(0, 20).map(m => <PLUCard key={m.id} member={m} variant="compact" />)}
            {filtered.length > 20 && <p className="text-xs text-muted text-center pt-1">Showing 20 of {fmt(filtered.length)}. Use search or the full directory.</p>}
          </div>
        </motion.section>
      </motion.div>
    </PageHeader>
  );
}
