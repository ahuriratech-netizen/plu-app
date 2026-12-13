import { useState, useMemo, useEffect } from "react";
import { Users, Search, MapPin, Filter, ChevronRight, Shield } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardBody } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";

type Level = "national" | "regional" | "district";
type Officer = { id: string; poNumber: string; name: string; role: string; level: Level; region: string; district: string; };

const OFFICERS: Officer[] = [
  { id: "n1", poNumber: "PLU-NAT-001", name: "Kainerugaba Muhoozi", role: "National Chairman",           level: "national", region: "Central",  district: "Kampala" },
  { id: "n2", poNumber: "PLU-NAT-002", name: "Justine Lumumba",     role: "Secretary General",           level: "national", region: "Central",  district: "Kampala" },
  { id: "n3", poNumber: "PLU-NAT-003", name: "Balaam Barugahara",   role: "National Youth Coordinator",  level: "national", region: "Central",  district: "Kampala" },
  { id: "n4", poNumber: "PLU-NAT-004", name: "Sarah Nanyondo",      role: "Women's League Chairperson",  level: "national", region: "Central",  district: "Wakiso" },
  { id: "n5", poNumber: "PLU-NAT-005", name: "Michael Okello",      role: "National Treasurer",          level: "national", region: "Northern", district: "Gulu" },
  { id: "n6", poNumber: "PLU-NAT-006", name: "Mary Aciro",          role: "Legal Advisor",               level: "national", region: "Northern", district: "Lira" },
  { id: "r1", poNumber: "PLU-REG-001", name: "Okot Michael",        role: "Northern Coordinator",        level: "regional", region: "Northern", district: "Gulu" },
  { id: "r2", poNumber: "PLU-REG-002", name: "Nakato Sarah",        role: "Central Coordinator",         level: "regional", region: "Central",  district: "Kampala" },
  { id: "r3", poNumber: "PLU-REG-003", name: "Wanyama Peter",       role: "Eastern Coordinator",         level: "regional", region: "Eastern",  district: "Mbale" },
  { id: "r4", poNumber: "PLU-REG-004", name: "Atim Grace",          role: "Western Coordinator",         level: "regional", region: "Western",  district: "Mbarara" },
  { id: "r5", poNumber: "PLU-REG-005", name: "Ssemakula David",     role: "Kampala Metro Coordinator",   level: "regional", region: "Central",  district: "Kampala" },
  { id: "d1",  poNumber: "PLU-DIS-001", name: "Ssekandi Joseph",    role: "Kampala District Chair",      level: "district", region: "Central",  district: "Kampala" },
  { id: "d2",  poNumber: "PLU-DIS-002", name: "Nabukeera Aisha",    role: "Wakiso District Chair",       level: "district", region: "Central",  district: "Wakiso" },
  { id: "d3",  poNumber: "PLU-DIS-003", name: "Odongo Patrick",     role: "Gulu District Chair",         level: "district", region: "Northern", district: "Gulu" },
  { id: "d4",  poNumber: "PLU-DIS-004", name: "Auma Beatrice",      role: "Lira District Chair",         level: "district", region: "Northern", district: "Lira" },
  { id: "d5",  poNumber: "PLU-DIS-005", name: "Tumwebaze Alice",    role: "Mbarara District Chair",      level: "district", region: "Western",  district: "Mbarara" },
  { id: "d6",  poNumber: "PLU-DIS-006", name: "Masaba Collins",     role: "Mbale District Chair",        level: "district", region: "Eastern",  district: "Mbale" },
  { id: "d7",  poNumber: "PLU-DIS-007", name: "Aciro Betty",        role: "Arua District Chair",         level: "district", region: "Northern", district: "Arua" },
  { id: "d8",  poNumber: "PLU-DIS-008", name: "Byaruhanga Moses",   role: "Fort Portal City Chair",      level: "district", region: "Western",  district: "Fort Portal" },
  { id: "d9",  poNumber: "PLU-DIS-009", name: "Namukasa Ruth",      role: "Jinja District Chair",        level: "district", region: "Eastern",  district: "Jinja" },
];

const LEVEL_COLORS: Record<Level, { bg: string; text: string; ring: string; tone: "accent" | "info" | "warning" }> = {
  national: { bg: "bg-brand-yellow/20", text: "text-black",   ring: "ring-brand-yellow/40", tone: "accent"  },
  regional: { bg: "bg-info/10",         text: "text-info",    ring: "ring-info/20",         tone: "info"    },
  district: { bg: "bg-warning/10",      text: "text-warning", ring: "ring-warning/20",      tone: "warning" },
};

export default function Officers() {
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState<Level | "all">("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => { const t = setTimeout(() => setLoading(false), 300); return () => clearTimeout(t); }, []);

  const filtered = useMemo(() => OFFICERS.filter(o => {
    if (level !== "all" && o.level !== level) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!(`${o.name} ${o.poNumber} ${o.role} ${o.district} ${o.region}`.toLowerCase().includes(q))) return false;
    }
    return true;
  }), [search, level]);

  return (
    <div className="animate-page-in max-w-md mx-auto px-4 pt-4 pb-28">
      <PageHeader
        icon={<Users className="w-5 h-5" />}
        title="Officers Directory"
        description="National, regional and district leadership of the Patriotic League of Uganda."
      />

      <div className="grid grid-cols-3 gap-3 mb-4">
        <Card><CardBody>
          <p className="text-[10px] uppercase font-bold text-subtle mb-1">National</p>
          <p className="text-2xl font-extrabold text-accent tabular-nums">{OFFICERS.filter(o => o.level === "national").length}</p>
        </CardBody></Card>
        <Card><CardBody>
          <p className="text-[10px] uppercase font-bold text-subtle mb-1">Regional</p>
          <p className="text-2xl font-extrabold text-info tabular-nums">{OFFICERS.filter(o => o.level === "regional").length}</p>
        </CardBody></Card>
        <Card><CardBody>
          <p className="text-[10px] uppercase font-bold text-subtle mb-1">District</p>
          <p className="text-2xl font-extrabold text-warning tabular-nums">{OFFICERS.filter(o => o.level === "district").length}</p>
        </CardBody></Card>
      </div>

      <Card className="mb-4"><CardBody className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-subtle pointer-events-none" />
          <input value={search} onChange={e => setSearch(e.target.value)} aria-label="Search officers by name, PO number or district" placeholder="Search by name, PO number, district..."
            className="w-full h-11 pl-10 pr-3 bg-surface border border-border rounded-control text-sm text-text placeholder:text-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="w-4 h-4 text-subtle" />
          {(["all", "national", "regional", "district"] as const).map(lv => (
            <button key={lv} onClick={() => setLevel(lv)}
              className={"px-3 py-1.5 rounded-full text-xs font-bold capitalize transition " + (level === lv ? "bg-accent text-[var(--plu-accent-contrast)]" : "bg-surface-alt text-muted hover:bg-border")}>
              {lv === "all" ? "All Levels" : lv}
            </button>
          ))}
        </div>
      </CardBody></Card>

      <p className="text-sm text-muted mb-3">
        <span className="font-bold text-text">{filtered.length}</span> officer{filtered.length !== 1 ? "s" : ""}
      </p>

      {loading && (
        <div className="space-y-2">{[1,2,3,4,5].map(i => (
          <Card key={i}><CardBody><div className="flex items-center gap-3 animate-pulse">
            <div className="w-12 h-12 rounded-full bg-surface-alt" />
            <div className="flex-1 space-y-2"><div className="h-3 bg-surface-alt rounded w-1/3" /><div className="h-2 bg-surface-alt rounded w-1/2" /></div>
          </div></CardBody></Card>
        ))}</div>
      )}

      {!loading && filtered.length === 0 && (
        <Card><CardBody><div className="text-center py-6">
          <Users className="w-12 h-12 text-subtle mx-auto mb-3" />
          <p className="font-bold text-text mb-1">No officers found</p>
          <p className="text-sm text-muted">Try adjusting filters.</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={() => { setSearch(""); setLevel("all"); }}>Clear filters</Button>
        </div></CardBody></Card>
      )}

      {!loading && filtered.length > 0 && (
        <div className="space-y-2">
          {filtered.map((o, i) => {
            const c = LEVEL_COLORS[o.level];
            const initials = o.name.split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase();
            return (
              <Card key={o.id} className={`animate-stagger-${Math.min(i + 1, 6)} group`}>
                <CardBody>
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center font-extrabold text-sm shrink-0 ring-2 ${c.bg} ${c.text} ${c.ring}`}>{initials}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h3 className="font-bold text-text truncate">{o.name}</h3>
                        <Badge tone={c.tone}>{o.level.charAt(0).toUpperCase() + o.level.slice(1)}</Badge>
                      </div>
                      <p className="text-sm text-muted mb-1">{o.role}</p>
                      <div className="flex items-center gap-3 text-xs text-subtle flex-wrap">
                        <span className="font-mono">{o.poNumber}</span>
                        <span className="flex items-center gap-2"><MapPin className="w-3 h-3" /> {o.district}, {o.region}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-subtle group-hover:text-accent transition-colors shrink-0" />
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}




