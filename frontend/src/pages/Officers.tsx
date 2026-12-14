import { useState, useMemo, useEffect } from "react";
import { Users, Search, MapPin, Filter } from "lucide-react";
import { api } from "../lib/api";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardBody } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";
import { photoSrc } from "../components/PLUCard";

type Level = "national" | "regional" | "district";
type Officer = {
  id: string; poNumber: string; name: string; role: string; level: string;
  region?: string | null; district?: string | null; location?: string | null;
  photoPath?: string | null; bio?: string | null;
};

const LEVELS: Level[] = ["national", "regional", "district"];
const LEVEL_STYLE: Record<Level, { ring: string; tone: "accent" | "info" | "warning" }> = {
  national: { ring: "ring-brand-yellow/50", tone: "accent" },
  regional: { ring: "ring-info/30", tone: "info" },
  district: { ring: "ring-warning/30", tone: "warning" },
};
const levelOf = (o: Officer): Level => (LEVELS.includes(o.level as Level) ? (o.level as Level) : "district");
const initials = (name: string) => name.split(/\s+/).map(p => p[0]).join("").slice(0, 2).toUpperCase();

/** Public directory of PLU officers, loaded from the officer register (GET /officers). */
export default function Officers() {
  const [officers, setOfficers] = useState<Officer[]>([]);
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState<Level | "all">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load() {
    setLoading(true); setError("");
    api.get("/officers", { params: { limit: 200 } })
      .then(r => setOfficers(Array.isArray(r.data?.officers) ? r.data.officers : []))
      .catch(() => setError("Could not load the officers directory. Check your connection and try again."))
      .finally(() => setLoading(false));
  }
  useEffect(load, []);

  const counts = useMemo(() => {
    const c: Record<Level, number> = { national: 0, regional: 0, district: 0 };
    officers.forEach(o => { c[levelOf(o)]++; });
    return c;
  }, [officers]);

  const filtered = useMemo(() => officers.filter(o => {
    if (level !== "all" && levelOf(o) !== level) return false;
    if (!search) return true;
    const hay = [o.name, o.poNumber, o.role, o.district, o.region, o.location].filter(Boolean).join(" ").toLowerCase();
    return hay.includes(search.toLowerCase());
  }), [officers, search, level]);

  return (
    <div className="animate-page-in max-w-md mx-auto px-4 pt-4 pb-28">
      <PageHeader
        icon={<Users className="w-5 h-5" />}
        title="Officers Directory"
        description="National, regional and district leadership of the Patriotic League of Uganda."
      />

      <div className="grid grid-cols-3 gap-3 mb-4">
        {LEVELS.map(lv => (
          <Card key={lv}><CardBody>
            <p className="text-[10px] uppercase font-bold text-subtle mb-1 capitalize">{lv}</p>
            <p className="text-2xl font-extrabold text-text tabular-nums">{loading ? "–" : counts[lv]}</p>
          </CardBody></Card>
        ))}
      </div>

      <Card className="mb-4"><CardBody className="space-y-3">
        <div className="relative">
          <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-subtle pointer-events-none" />
          <input type="search" value={search} onChange={e => setSearch(e.target.value)}
            aria-label="Search officers by name, PO number or district" placeholder="Search by name, PO number, district..."
            className="w-full h-11 pl-10 pr-3 bg-surface border border-border rounded-control text-sm text-text placeholder:text-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by level">
          <Filter aria-hidden="true" className="w-4 h-4 text-subtle" />
          {(["all", ...LEVELS] as const).map(lv => (
            <button key={lv} type="button" onClick={() => setLevel(lv)} aria-pressed={level === lv}
              className={"px-3 py-1.5 min-h-[32px] rounded-full text-xs font-bold capitalize transition " + (level === lv ? "bg-plu-ink text-white dark:bg-plu-yellow dark:text-plu-ink" : "bg-surface-alt text-muted hover:bg-border")}>
              {lv === "all" ? "All levels" : lv}
            </button>
          ))}
        </div>
      </CardBody></Card>

      {loading && <SkeletonList rows={5} label="Loading officers" />}

      {!loading && error && (
        <Card><CardBody>
          <p role="alert" className="text-sm text-error mb-3">{error}</p>
          <Button variant="secondary" size="sm" onClick={load}>Try again</Button>
        </CardBody></Card>
      )}

      {!loading && !error && filtered.length === 0 && (
        <Card><CardBody>
          <EmptyState
            icon={<Users className="w-7 h-7" />}
            title={officers.length === 0 ? "No officers published yet" : "No officers match your search"}
            description={officers.length === 0 ? "Officers appear here once the party secretariat adds them." : "Try a different name or level."}
            action={officers.length > 0 ? <Button variant="secondary" size="sm" onClick={() => { setSearch(""); setLevel("all"); }}>Clear filters</Button> : undefined}
          />
        </CardBody></Card>
      )}

      {!loading && !error && filtered.length > 0 && (
        <>
          <p className="text-sm text-muted mb-3" aria-live="polite">
            <span className="font-bold text-text">{filtered.length}</span> officer{filtered.length !== 1 ? "s" : ""}
          </p>
          <ul className="space-y-2">
            {filtered.map(o => {
              const lv = levelOf(o);
              const img = photoSrc(o);
              const place = [o.district || o.location, o.region].filter(Boolean).join(", ");
              return (
                <li key={o.id}>
                  <Card><CardBody>
                    <div className="flex items-center gap-3">
                      {img
                        ? <img src={img} alt="" className={`w-12 h-12 rounded-full object-cover ring-2 shrink-0 ${LEVEL_STYLE[lv].ring}`} />
                        : <div aria-hidden="true" className={`w-12 h-12 rounded-full flex items-center justify-center font-extrabold text-sm shrink-0 ring-2 bg-surface-alt text-text ${LEVEL_STYLE[lv].ring}`}>{initials(o.name)}</div>}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <h3 className="font-bold text-text truncate">{o.name}</h3>
                          <Badge tone={LEVEL_STYLE[lv].tone}>{lv.charAt(0).toUpperCase() + lv.slice(1)}</Badge>
                        </div>
                        <p className="text-sm text-muted mb-1">{o.role}</p>
                        <div className="flex items-center gap-3 text-xs text-subtle flex-wrap">
                          <span className="font-mono">{o.poNumber}</span>
                          {place && <span className="flex items-center gap-1"><MapPin aria-hidden="true" className="w-3 h-3" /> {place}</span>}
                        </div>
                      </div>
                    </div>
                  </CardBody></Card>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
