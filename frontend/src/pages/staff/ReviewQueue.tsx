import { apiFetch } from "../../lib/apiBase";
import { useState, useEffect } from "react";
import { api } from "../../lib/apiBase";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../lib/auth";
import { ArrowLeft, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card, CardBody } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";

interface QueueItem {
  id: string;
  pcNumber: string;
  name: string;
  photoPath: string;
  status: string;
  createdAt: string;
}

export default function ReviewQueue() {
  const navigate = useNavigate();
  const { token } = useAuth() as any;
  const [items, setItems] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const r = await apiFetch("/review/photos/queue", { headers: { Authorization: "Bearer " + token } });
      if (!r.ok) throw new Error();
      const j = await r.json();
      setItems(j.records || []);
    } catch {
      setError("Could not load review queue");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [token]);

  async function approve(id: string) {
    setBusy(id);
    try {
      const r = await apiFetch("/review/" + id + "/photo/approve", {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      });
      if (!r.ok) throw new Error();
      setItems(prev => prev.filter(i => i.id !== id));
    } catch {
      alert("Approve failed");
    } finally {
      setBusy(null);
    }
  }

  async function reject(id: string) {
    if (!reason.trim()) { alert("Enter a rejection reason"); return; }
    setBusy(id);
    try {
      const r = await apiFetch("/review/" + id + "/photo/reject", {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      if (!r.ok) throw new Error();
      setItems(prev => prev.filter(i => i.id !== id));
      setRejecting(null);
      setReason("");
    } catch {
      alert("Reject failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 pt-2 pb-28 animate-page-in">
      <PageHeader
        title="Review Queue"
        description={`${items.length} photo${items.length !== 1 ? "s" : ""} pending review`}
        actions={
          <Button variant="ghost" size="sm" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
        }
      />

      {loading && (
        <div className="text-center py-6">
          <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs text-subtle font-bold uppercase tracking-widest">Loading queue</p>
        </div>
      )}

      {error && (
        <Card className="border-error/30 bg-error/5">
          <CardBody>
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-error shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-error">{error}</p>
                <button onClick={async () => { setLoading(true); try { await load(); } finally { setLoading(false); } }} disabled={loading} className="text-xs text-error underline mt-1 disabled:opacity-50">{loading ? "Loading..." : "Try again"}</button>
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {!loading && !error && items.length === 0 && (
        <Card>
          <CardBody>
            <div className="text-center py-6">
              <CheckCircle2 className="w-16 h-16 text-success mx-auto mb-3" />
              <p className="text-lg font-black text-text mb-1">All caught up</p>
              <p className="text-sm text-muted">No photos waiting for review</p>
            </div>
          </CardBody>
        </Card>
      )}

      <div className="space-y-4">
        {items.map(item => (
          <Card key={item.id} className="overflow-hidden">
            <div className="aspect-[4/3] bg-brand-black relative">
              <img
                src={item.photoPath}
                alt={item.name}
                className="w-full h-full object-contain"
                onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
              />
            </div>
            <CardBody>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-sm font-black text-text">{item.name}</p>
                  <p className="text-[11px] text-subtle">{item.pcNumber} &middot; submitted {new Date(item.createdAt).toLocaleDateString()}</p>
                </div>
                <Badge tone="warning">{item.status}</Badge>
              </div>

              {rejecting === item.id ? (
                <div className="space-y-2">
                  <textarea
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                    aria-label="Reason for rejection (shown to the member)" placeholder="Reason for rejection (shown to the member)"
                    className="w-full px-3 py-2 bg-surface border border-error/30 rounded-control text-sm text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-error"
                    rows={2}
                  />
                  <div className="flex gap-2">
                    <Button variant="secondary" className="flex-1" onClick={() => { setRejecting(null); setReason(""); }}>
                      Cancel
                    </Button>
                    <Button variant="danger" className="flex-1" onClick={() => reject(item.id)} disabled={busy === item.id} loading={busy === item.id}>
                      Confirm reject
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Button variant="secondary" className="flex-1" onClick={() => setRejecting(item.id)}>
                    <XCircle className="w-4 h-4 text-error" /> Reject
                  </Button>
                  <Button className="flex-1" onClick={() => approve(item.id)} disabled={busy === item.id} loading={busy === item.id}>
                    <CheckCircle2 className="w-4 h-4" /> Approve
                  </Button>
                </div>
              )}
            </CardBody>
          </Card>
        ))}
      </div>
    </div>
  );
}




