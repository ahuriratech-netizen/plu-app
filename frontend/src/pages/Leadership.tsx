import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, type Variants } from "framer-motion";
import { X, Users, ExternalLink, ChevronRight } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { useReducedMotion } from "../lib/useReducedMotion";
import { LEADERS, LEADER_GROUPS, SUPPORT_TEAMS, STRUCTURE, type Leader } from "../data/leaders";
import { PLU } from "../data/plu";

const initials = (n: string) => n.replace(/^(Gen|Hon|Rt|Dr|Mr|Owek|Counsel)\.?\s+/g, "").split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();

function LeaderPhoto({ l, className }: { l: Leader; className: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className={className + " flex items-center justify-center bg-plu-ink text-plu-yellow font-black text-xl"} aria-hidden="true">{initials(l.name)}</div>;
  return <img src={l.photo} alt="" loading="lazy" decoding="async" width={480} height={480} onError={() => setFailed(true)} className={className + " object-cover object-top bg-ink-100"} />;
}

/** Full profile in an accessible modal dialog. */
function Profile({ l, onClose }: { l: Leader; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }} aria-labelledby="leader-name"
      className="w-[min(92vw,28rem)] max-h-[88vh] p-0 rounded-card bg-surface text-text backdrop:bg-black/60 motion-safe:animate-fade-in-up">
      <div className="relative">
        <LeaderPhoto l={l} className="w-full aspect-square" />
        <button type="button" onClick={onClose} aria-label="Close profile"
          className="absolute top-3 right-3 w-11 h-11 rounded-full bg-black/60 text-white flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow">
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
      <div className="p-5">
        <h2 id="leader-name" className="text-xl font-black">{l.name}</h2>
        <p className="text-sm font-bold text-plu-red mt-1">{l.role}</p>
        <p className="text-sm text-muted mt-3 leading-relaxed">{l.bio}</p>
      </div>
    </dialog>
  );
}

/** PLU leadership from plu.org.ug: chairman, grouped leaders, support teams and the national structure. */
export default function Leadership() {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState<Leader | null>(null);
  const [chair, ...others] = LEADERS;

  const list: Variants = { hidden: {}, show: { transition: { staggerChildren: reduced ? 0 : 0.05 } } };
  const item: Variants = reduced
    ? { hidden: { opacity: 1 }, show: { opacity: 1 } }
    : { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" } } };

  return (
    <PageHeader title="Leadership" description={`${LEADERS.length} national leaders of the Patriotic League of Uganda`}>
      <div className="w-full max-w-md md:max-w-3xl mx-auto px-4 pt-2 pb-28 space-y-8">

        {/* Chairman */}
        <motion.button type="button" onClick={() => setOpen(chair)} initial={reduced ? false : { opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }}
          className="relative w-full overflow-hidden rounded-card bg-plu-ink text-left text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-plu-yellow">
          <LeaderPhoto l={chair} className="w-full aspect-[4/3] opacity-90" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
          <div className="absolute bottom-0 p-5">
            <p className="text-[11px] font-black uppercase tracking-widest text-plu-yellow">Chairman</p>
            <h2 className="text-2xl font-black leading-tight">{chair.name}</h2>
            <p className="text-sm text-white/80 mt-1">{PLU.motto}</p>
            <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-plu-yellow">Read profile <ChevronRight className="w-3 h-3" aria-hidden="true" /></span>
          </div>
        </motion.button>

        {/* Groups */}
        {LEADER_GROUPS.map(g => {
          const people = others.filter(l => l.group === g.id);
          if (!people.length) return null;
          return (
            <section key={g.id} aria-labelledby={`grp-${g.id}`}>
              <h2 id={`grp-${g.id}`} className="text-lg font-black text-text">{g.title}</h2>
              <p className="text-sm text-muted mb-3">{g.description}</p>
              <motion.ul className="grid grid-cols-2 md:grid-cols-3 gap-3" variants={list} initial="hidden" whileInView="show" viewport={{ once: true, margin: "-40px" }}>
                {people.map(l => (
                  <motion.li key={l.name} variants={item}>
                    <button type="button" onClick={() => setOpen(l)}
                      className="hover-lift w-full h-full text-left rounded-card border border-border bg-surface overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-ink dark:focus-visible:ring-plu-yellow">
                      <LeaderPhoto l={l} className="w-full aspect-square" />
                      <span className="block p-3">
                        <span className="block text-sm font-bold text-text leading-snug">{l.name}</span>
                        <span className="block text-xs text-muted mt-0.5 line-clamp-2">{l.role}</span>
                      </span>
                    </button>
                  </motion.li>
                ))}
              </motion.ul>
            </section>
          );
        })}

        {/* Support teams */}
        <section aria-labelledby="teams">
          <h2 id="teams" className="text-lg font-black text-text">Support teams</h2>
          <p className="text-sm text-muted mb-3">Specialist teams supporting PLU work across the country.</p>
          <div className="space-y-2">
            {SUPPORT_TEAMS.map(t => (
              <details key={t.team} className="group rounded-card border border-border bg-surface">
                <summary className="flex items-center gap-3 p-4 min-h-[56px] cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  <Users className="w-5 h-5 text-text shrink-0" aria-hidden="true" />
                  <span className="flex-1 font-semibold text-text">{t.team}</span>
                  <span className="text-xs text-muted">{t.people.length} {t.people.length === 1 ? "person" : "people"}</span>
                  <ChevronRight className="w-4 h-4 text-subtle motion-safe:transition-transform group-open:rotate-90" aria-hidden="true" />
                </summary>
                <ul className="px-4 pb-4 space-y-2">
                  {t.people.map(p => (
                    <li key={p.name} className="flex items-center gap-3">
                      <span className="w-9 h-9 rounded-full bg-plu-yellow/30 text-text text-xs font-black flex items-center justify-center shrink-0" aria-hidden="true">{initials(p.name)}</span>
                      <span><span className="block text-sm font-semibold text-text">{p.name}</span>{p.role && <span className="block text-xs text-muted">{p.role}</span>}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </section>

        {/* Structure */}
        <section aria-labelledby="structure">
          <h2 id="structure" className="text-lg font-black text-text">From national leadership to every village</h2>
          <p className="text-sm text-muted mb-3">Committee positions at each level of PLU.</p>
          <ol className="rounded-card border border-border bg-surface divide-y divide-border">
            {STRUCTURE.map((s, i) => (
              <li key={s.level} className="flex items-center gap-3 p-4">
                <span className="w-7 h-7 rounded-full bg-plu-ink text-white dark:bg-plu-yellow dark:text-plu-ink text-xs font-black flex items-center justify-center shrink-0" aria-hidden="true">{i + 1}</span>
                <span className="flex-1 text-sm font-semibold text-text">{s.level}</span>
                <span className="text-sm font-black text-text tabular-nums">{s.positions.toLocaleString("en-US")}</span>
              </li>
            ))}
          </ol>
        </section>

        <div className="flex flex-col gap-2 text-sm">
          <Link to="/officers" className="font-bold text-text underline underline-offset-2">Officers directory (PO numbers) →</Link>
          <a href={`${PLU.website}/leadership/`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-muted underline underline-offset-2">
            Source: plu.org.ug <ExternalLink className="w-3 h-3" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      </div>
      {open && <Profile l={open} onClose={() => setOpen(null)} />}
    </PageHeader>
  );
}
