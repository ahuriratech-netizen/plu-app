import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { CheckCircle, Search, Filter, FileText, MapPin, Shield, AlertTriangle, Loader2, ArrowRight } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card, CardBody } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";

export default function CorrWall() {
  const [entries, setEntries] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get("/corruption/wall"),
      api.get("/corruption/stats").catch(() => ({ data: null })),
    ]).then(([wall, st]) => {
      setEntries(Array.isArray(wall.data) ? wall.data : (wall.data?.reports || []));
      if (st.data) setStats(st.data);
    }).catch(() => setError("Could not load public records"))
      .finally(() => setLoading(false));
  }, []);

  const filtered = entries.filter(e => !search || (e.trackingCode + (e.summary || "") + (e.location || "")).toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="max-w-md mx-auto px-4 pt-2 pb-28 animate-page-in">
      <PageHeader title="Wall of Justice" description="Public record of corruption cases PLU has formally acted on." />

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <Card><CardBody><p className="text-xs text-subtle uppercase font-bold">Total</p><p className="text-2xl font-black text-text mt-1">{stats.total || 0}</p></CardBody></Card>
          <Card><CardBody><p className="text-xs text-subtle uppercase font-bold">Investigating</p><p className="text-2xl font-black text-warning mt-1">{stats.byStage?.INVESTIGATING || 0}</p></CardBody></Card>
          <Card><CardBody><p className="text-xs text-subtle uppercase font-bold">Referred</p><p className="text-2xl font-black text-info mt-1">{stats.byStage?.REFERRED || 0}</p></CardBody></Card>
          <Card><CardBody><p className="text-xs text-subtle uppercase font-bold">Resolved</p><p className="text-2xl font-black text-success mt-1">{stats.byStage?.CLOSED || 0}</p></CardBody></Card>
        </div>
      )}

      <Card className="mb-4"><CardBody>
        <Input aria-label="Search public records" placeholder="Search code, district, summary..." value={search} onChange={e => setSearch(e.target.value)} />
      </CardBody></Card>

      {loading && <div className="text-center py-6"><Loader2 className="w-5 h-5 animate-spin inline text-muted" /> Loading...</div>}
      {error && <div className="p-3 bg-error/10 text-error rounded-card text-sm mb-4"><AlertTriangle className="w-5 h-5 inline mr-2" />{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <Card><CardBody>
          <div className="text-center py-6"><Shield className="w-10 h-10 text-subtle mx-auto mb-2" /><p className="font-bold text-text">No public records yet</p><p className="text-sm text-muted mt-1">Cases appear here once formally concluded.</p></div>
        </CardBody></Card>
      )}

      <div className="space-y-3">
        {filtered.map(e => (
          <Card key={e.id} className="border-l-4 border-l-success">
            <CardBody>
              <div className="flex justify-between items-start gap-3 flex-wrap mb-2">
                <div className="flex items-center gap-2 text-success text-xs font-bold uppercase"><CheckCircle className="w-4 h-4" /><span>{e.status || e.stage || "Resolved"}</span></div>
                <span className="font-mono text-xs text-subtle">{e.trackingCode}</span>
              </div>
              <h3 className="font-bold text-text">{e.category?.replace(/_/g, " ") || "Corruption case"}</h3>
              {e.summary && <p className="text-sm text-muted mt-1 line-clamp-3">{e.summary}</p>}
              <div className="flex flex-wrap gap-3 text-xs text-subtle pt-2 border-t border-border mt-2">
                {e.location && <span className="flex items-center gap-2"><MapPin className="w-3 h-3" />{e.location}</span>}
                {e.closedAt && <span className="flex items-center gap-2"><FileText className="w-3 h-3" />{new Date(e.closedAt).toLocaleDateString("en-GB")}</span>}
              </div>
            </CardBody>
          </Card>
        ))}
      </div>

      <div className="flex gap-2 mt-4">
        <a href="/corruption/report" className="flex-1 py-2.5 bg-error text-white rounded-control text-sm font-bold text-center hover:opacity-90 flex items-center justify-center gap-2">Report <ArrowRight className="w-4 h-4" /></a>
        <a href="/corruption/track" className="flex-1 py-2.5 border border-border text-text rounded-control text-sm font-bold text-center hover:bg-surface-alt">Track Report</a>
      </div>
    </div>
  );
}





