import { useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";
import { api } from "../lib/api";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardBody } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Alert } from "../components/ui/Alert";
import { SkeletonList } from "../components/ui/Skeleton";

const PERIODS = [
  { key: "1w", label: "7 days" },
  { key: "1m", label: "30 days" },
  { key: "1y", label: "12 months" },
] as const;

const fmt = (n: unknown) => (typeof n === "number" ? n.toLocaleString("en-US") : "—");

/** One-series bar list: label, proportional bar, value as text (no color-only meaning). */
function BarList({ title, rows }: { title: string; rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map(r => r.value));
  return (
    <Card><CardBody>
      <h2 className="font-bold text-text mb-3">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-muted">No data for this period.</p> : (
        <ul className="space-y-2">
          {rows.map(r => (
            <li key={r.label} className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-2 text-sm">
              <span className="text-muted truncate" title={r.label}>{r.label}</span>
              <span className="h-3 bg-surface-alt rounded" aria-hidden="true">
                <span className="block h-3 rounded bg-plu-ink dark:bg-plu-yellow" style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value ? 4 : 0 }} />
              </span>
              <span className="text-right font-bold tabular-nums text-text">{fmt(r.value)}</span>
            </li>
          ))}
        </ul>
      )}
    </CardBody></Card>
  );
}

/** National analytics from live database counts (GET /admin/stats). */
export default function AdminAnalytics() {
  const [period, setPeriod] = useState<string>("1m");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load(p = period) {
    setLoading(true); setError("");
    api.get("/admin/stats", { params: { period: p } })
      .then(r => setData(r.data))
      .catch(e => setError(e?.response?.status === 403 ? "Only party administrators can view national analytics." : "Could not load analytics. Try again."))
      .finally(() => setLoading(false));
  }
  useEffect(() => { load(period); }, [period]);

  const kpis = data ? [
    { label: "Total members", value: data.totalMembers },
    { label: "New this period", value: data.newInPeriod },
    { label: "Awaiting review", value: data.pendingReviews },
    { label: "Active in last 30 days", value: data.recentlyActive?.active },
    { label: "Regions represented", value: data.activeRegions },
    { label: "Corruption reports", value: data.corruption?.total },
  ] : [];

  return (
    <div className="animate-page-in max-w-3xl mx-auto px-4 pt-4 pb-28">
      <PageHeader icon={<BarChart3 className="w-5 h-5" />} title="National Analytics" description="Live counts from the membership register." />

      <div className="flex gap-2 mb-4" role="group" aria-label="Time period">
        {PERIODS.map(p => (
          <button key={p.key} type="button" onClick={() => setPeriod(p.key)} aria-pressed={period === p.key}
            className={"px-3 py-1.5 min-h-[36px] rounded-full text-xs font-bold transition " + (period === p.key ? "bg-plu-ink text-white dark:bg-plu-yellow dark:text-plu-ink" : "bg-surface-alt text-muted hover:bg-border")}>
            {p.label}
          </button>
        ))}
      </div>

      {loading && <SkeletonList rows={4} label="Loading analytics" />}
      {!loading && error && <Card><CardBody><Alert tone="error">{error}</Alert><div className="mt-3"><Button variant="secondary" size="sm" onClick={() => load()}>Try again</Button></div></CardBody></Card>}

      {!loading && !error && data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {kpis.map(k => (
              <Card key={k.label}><CardBody>
                <p className="text-xs text-muted font-semibold">{k.label}</p>
                <p className="text-2xl font-extrabold text-text tabular-nums mt-1">{fmt(k.value)}</p>
              </CardBody></Card>
            ))}
          </div>
          <BarList title="New registrations" rows={(data.registrationsSeries || []).map((r: any) => ({ label: String(r.bucket), value: Number(r.count) || 0 }))} />
          <BarList title="New members by region" rows={(data.byRegion || []).map((r: any) => ({ label: String(r.region), value: Number(r.count) || 0 }))} />
          <BarList title="Corruption reports by stage" rows={(data.corruption?.byStage || []).map((r: any) => ({ label: String(r.stage), value: Number(r.count) || 0 }))} />
        </div>
      )}
    </div>
  );
}
