import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { Loader2, FileText, ChevronRight } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card, CardBody } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";

const COLOR_MAP: Record<string, { bg: string; text: string }> = {
  legal:         { bg: "bg-info/10",    text: "text-info" },
  investigation: { bg: "bg-warning/10", text: "text-warning" },
  prosecution:   { bg: "bg-error/10",   text: "text-error" },
  court:         { bg: "bg-success/10", text: "text-success" },
  superadmin:    { bg: "bg-accent/10",  text: "text-accent" },
};

export default function StaffDash({ role, title, color }: { role: string; title: string; color: string }) {
  const [cases, setCases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const palette = COLOR_MAP[color] || COLOR_MAP.legal;

  useEffect(() => {
    setLoading(true); setError("");
    api.get("/dashboard/" + role).then(r => setCases(r.data.cases || []))
      .catch(e => setError(e?.response?.status === 403 ? "Your account does not have access to this dashboard." : "Could not load cases. Check your connection and try again."))
      .finally(() => setLoading(false));
  }, [role]);

  return (
    <div className="animate-page-in max-w-md mx-auto px-4 pt-4 pb-28">
      <PageHeader title={title} description={loading || error ? "Cases assigned to you" : cases.length + " pending case" + (cases.length !== 1 ? "s" : "")} />
      {loading ? <div role="status" className="text-center py-6"><Loader2 aria-hidden="true" className="animate-spin w-8 h-8 mx-auto text-subtle" /><span className="sr-only">Loading cases</span></div>
      : error ? <Card><CardBody><p role="alert" className="text-center py-6 text-error text-sm">{error}</p></CardBody></Card>
      : cases.length === 0 ? <Card><CardBody><div className="text-center py-6 text-muted text-sm">No cases assigned.</div></CardBody></Card>
      : <div className="space-y-3">{cases.map((c: any) => (
          <Card key={c.id}>
            <CardBody>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={"w-10 h-10 rounded-control flex items-center justify-center " + palette.bg}><FileText className={"w-5 h-5 " + palette.text} /></div>
                  <div><p className="font-bold text-text text-sm">{c.trackingCode}</p><p className="text-xs text-muted">{c.stage}</p></div>
                </div>
                <ChevronRight className="w-5 h-5 text-subtle" />
              </div>
            </CardBody>
          </Card>
        ))}</div>}
    </div>
  );
}


