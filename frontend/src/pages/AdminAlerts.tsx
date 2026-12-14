import { useEffect, useMemo, useState } from "react";
import { Bell, Search } from "lucide-react";
import { api } from "../lib/api";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardBody } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Alert } from "../components/ui/Alert";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";

type Entry = { id: string; action: string; actorPc?: string | null; targetPc?: string | null; createdAt: string; meta?: any };

const when = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};
const pretty = (a: string) => a.replace(/_/g, " ").toLowerCase().replace(/^\w/, c => c.toUpperCase());

/** System activity feed from the audit log (GET /audit/recent, latest 50). */
export default function AdminAlerts() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  function load() {
    setLoading(true); setError("");
    api.get("/audit/recent")
      .then(r => setEntries(r.data?.entries || []))
      .catch(e => setError(e?.response?.status === 403 ? "Only party administrators can view system activity." : "Could not load activity. Try again."))
      .finally(() => setLoading(false));
  }
  useEffect(load, []);

  const filtered = useMemo(() => entries.filter(e =>
    !search || [e.action, e.actorPc, e.targetPc].filter(Boolean).join(" ").toLowerCase().includes(search.toLowerCase())
  ), [entries, search]);

  return (
    <div className="animate-page-in max-w-2xl mx-auto px-4 pt-4 pb-28">
      <PageHeader icon={<Bell className="w-5 h-5" />} title="System Activity" description="The 50 most recent actions recorded in the audit log." />

      <Card className="mb-4"><CardBody>
        <div className="relative">
          <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-subtle pointer-events-none" />
          <input type="search" aria-label="Search activity by action or PC number" placeholder="Search by action or PC number..." value={search} onChange={e => setSearch(e.target.value)}
            className="w-full h-11 pl-10 pr-3 bg-surface border border-border rounded-control text-sm text-text placeholder:text-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
        </div>
      </CardBody></Card>

      {loading && <SkeletonList rows={6} label="Loading activity" />}
      {!loading && error && <Card><CardBody><Alert tone="error">{error}</Alert><div className="mt-3"><Button variant="secondary" size="sm" onClick={load}>Try again</Button></div></CardBody></Card>}
      {!loading && !error && filtered.length === 0 && <Card><CardBody><EmptyState title={entries.length ? "Nothing matches your search" : "No activity recorded yet"} /></CardBody></Card>}
      {!loading && !error && filtered.length > 0 && (
        <Card>
          <ul className="divide-y divide-border">
            {filtered.map(e => (
              <li key={e.id} className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-text">{pretty(e.action)}</p>
                  <p className="text-xs text-muted font-mono mt-0.5">
                    {e.actorPc ? `By ${e.actorPc}` : "System"}{e.targetPc && e.targetPc !== e.actorPc ? ` → ${e.targetPc}` : ""}
                  </p>
                </div>
                <time dateTime={e.createdAt} className="text-xs text-subtle whitespace-nowrap">{when(e.createdAt)}</time>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
