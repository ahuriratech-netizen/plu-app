import { useState } from "react";
import { api } from "../../lib/api";
import { Search, Loader2, AlertTriangle, CheckCircle, Clock, FileText, Shield } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card, CardBody } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";

const STAGES = [
  { value: "RECEIVED",      label: "Received",      desc: "Your report has been logged securely." },
  { value: "TRIAGED",       label: "Triaged",       desc: "A reviewer has assessed priority." },
  { value: "INVESTIGATING", label: "Investigating", desc: "Evidence is being gathered." },
  { value: "REFERRED",      label: "Referred",      desc: "Case referred to authorities." },
  { value: "CLOSED",        label: "Closed",        desc: "Investigation concluded." },
];

function stageIndex(stage: string) { const i = STAGES.findIndex(s => s.value === stage); return i < 0 ? 0 : i; }
function stageTone(stage: string) {
  if (stage === "CLOSED") return "success" as const;
  if (stage === "REFERRED") return "info" as const;
  if (stage === "INVESTIGATING") return "warning" as const;
  if (stage === "TRIAGED") return "accent" as const;
  return "neutral" as const;
}

export default function CorrTrack() {
  const [code, setCode] = useState("");
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function track(e: React.FormEvent) {
    e.preventDefault(); if (!code.trim()) return;
    setBusy(true); setData(null); setErr("");
    try {
      const res = await api.get("/corruption/track/" + code.trim().toUpperCase());
      if (!res.data || !res.data.trackingCode) setErr("No report found with that tracking code.");
      else setData(res.data);
    } catch (ex: any) {
      setErr(ex.response?.status === 404 ? "No report found with that tracking code." : "Could not connect.");
    } finally { setBusy(false); }
  }

  const currentIdx = data ? stageIndex(data.stage) : -1;

  return (
    <div className="max-w-md mx-auto px-4 pt-2 pb-28 animate-page-in">
      <PageHeader title="Track Your Report" description="Enter your tracking code to see the status." />
      <form onSubmit={track} className="flex gap-2 mb-4">
        <Input aria-label="Report tracking code" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="PLU-COR-XXXX-XXXX" className="flex-1 font-mono uppercase" required disabled={busy} />
        <Button type="submit" disabled={busy} loading={busy}>{!busy && <Search className="w-4 h-4" />}Check</Button>
      </form>

      {err && <div className="p-4 bg-error/10 text-error rounded-card text-sm border border-error/30 flex items-start gap-2 mb-4"><AlertTriangle className="w-5 h-5 shrink-0" />{err}</div>}

      {data && (<div className="space-y-4">
        <Card><CardBody className="space-y-4">
          <div className="flex justify-between items-start flex-wrap gap-3">
            <div><p className="text-xs text-subtle uppercase font-bold">Tracking Code</p><p className="font-mono text-lg font-bold text-text">{data.trackingCode}</p></div>
            <Badge tone={stageTone(data.stage)}>{data.stage}</Badge>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-border">
            {data.category && <div><p className="text-xs text-subtle uppercase">Category</p><p className="text-sm font-bold text-text">{data.category?.replace(/_/g, " ")}</p></div>}
            {data.severity && <div><p className="text-xs text-subtle uppercase">Severity</p><p className="text-sm font-bold text-text">{data.severity}</p></div>}
            {data.location && <div><p className="text-xs text-subtle uppercase">District</p><p className="text-sm font-bold text-text">{data.location}</p></div>}
            {data.createdAt && <div><p className="text-xs text-subtle uppercase">Submitted</p><p className="text-sm font-bold text-text">{new Date(data.createdAt).toLocaleDateString("en-GB")}</p></div>}
          </div>
        </CardBody></Card>

        <Card><CardBody>
          <h2 className="font-bold text-text mb-3">Progress</h2>
          <div>{STAGES.map((s, i) => {
            const done = i <= currentIdx; const curr = i === currentIdx;
            return (
              <div key={s.value} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className={"w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold " + (done ? "bg-accent text-[var(--plu-accent-contrast)]" : "bg-surface-alt text-subtle")}>{done ? <CheckCircle className="w-4 h-4" /> : i + 1}</div>
                  {i < STAGES.length - 1 && <div className={"w-0.5 h-10 " + (i < currentIdx ? "bg-accent" : "bg-surface-alt")} />}
                </div>
                <div className="pb-3 flex-1">
                  <p className={"text-sm font-bold " + (curr ? "text-text" : done ? "text-text" : "text-subtle")}>{s.label} {curr && <span className="text-xs font-black text-plu-red">(current)</span>}</p>
                  <p className={"text-xs " + (done ? "text-muted" : "text-subtle")}>{s.desc}</p>
                </div>
              </div>
            );
          })}</div>
        </CardBody></Card>

        {data.updates && data.updates.length > 0 && (
          <Card><CardBody>
            <h2 className="font-bold text-text mb-3">Updates</h2>
            <div className="space-y-2">{data.updates.map((u: any, i: number) => (
              <div key={i} className="flex gap-3 text-sm"><Clock className="w-4 h-4 text-subtle shrink-0 mt-1" /><div><p className="text-text">{u.message || u.note}</p><p className="text-xs text-subtle">{u.createdAt ? new Date(u.createdAt).toLocaleString("en-GB") : ""}</p></div></div>
            ))}</div>
          </CardBody></Card>
        )}

        <Button variant="secondary" onClick={() => { setData(null); setCode(""); }} className="w-full">Track Another</Button>
      </div>)}
    </div>
  );
}


