import { useCallback, useEffect, useState } from "react";
import { Bell, ShieldAlert, Info, CheckCheck, RefreshCw } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";
import { apiFetch } from "../lib/apiBase";

type Notification = { id: string; title: string; body: string; severity: string; category: string; readAt: string | null; createdAt: string };
type Filter = "all" | "unread" | "alerts";
const isAlert = (n: Notification) => n.severity !== "info";

function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 3600) return Math.max(1, Math.round(s / 60)) + " min ago";
  if (s < 86400) return Math.round(s / 3600) + " h ago";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function Notifications() {
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const r = await apiFetch("/notifications");
      if (!r.ok) throw new Error("Could not load notifications (" + r.status + ").");
      setItems((await r.json()).notifications ?? []);
    } catch (e: any) {
      setError(e?.message || "Could not load notifications.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function markRead(id: string) {
    setItems(list => list.map(n => n.id === id ? { ...n, readAt: n.readAt ?? new Date().toISOString() } : n));
    await apiFetch("/notifications/" + id + "/read", { method: "POST" }).catch(() => {});
  }
  async function markAllRead() {
    setItems(list => list.map(n => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })));
    await apiFetch("/notifications/read-all", { method: "POST" }).catch(() => {});
  }

  const shown = items.filter(n => filter === "all" || (filter === "unread" ? !n.readAt : isAlert(n)));
  const unread = items.filter(n => !n.readAt).length;

  return (
    <PageHeader title="Notifications" description={unread ? unread + " unread" : "Your alerts and updates"}>
      <div className="p-4 sm:p-6 max-w-md md:max-w-2xl mx-auto pb-32">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div role="tablist" aria-label="Filter notifications" className="flex gap-2">
            {(["all", "unread", "alerts"] as const).map(f => (
              <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
                className={`px-4 py-2 min-h-[40px] rounded-full text-xs font-bold capitalize focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow ${filter === f ? "bg-plu-ink text-white" : "bg-ink-100 text-ink-700 hover:bg-ink-200"}`}>
                {f}
              </button>
            ))}
          </div>
          <button onClick={markAllRead} disabled={!unread}
            className="text-xs font-bold text-text flex items-center gap-1 px-2 py-2 rounded-lg disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow">
            <CheckCheck size={16} aria-hidden="true" /> Mark all read
          </button>
        </div>

        {loading ? <SkeletonList rows={4} label="Loading notifications" />
        : error ? (
          <div role="alert" className="p-4 rounded-2xl border border-error/30 bg-error/10 text-error text-sm flex items-center justify-between gap-3">
            <span>{error}</span>
            <button onClick={load} className="flex items-center gap-1 font-bold underline focus:outline-none focus-visible:ring-2 focus-visible:ring-error rounded"><RefreshCw size={14} aria-hidden="true" /> Retry</button>
          </div>
        ) : shown.length === 0 ? (
          <EmptyState icon={<Bell className="w-7 h-7" />} title={filter === "all" ? "No notifications yet" : "Nothing here"}
            description={filter === "all" ? "Announcements from PLU and updates about your membership will appear here." : "Try another filter."} />
        ) : (
          <ul className="flex flex-col gap-3">
            {shown.map(n => (
              <li key={n.id}>
                <button onClick={() => markRead(n.id)} aria-label={(n.readAt ? "" : "Unread. ") + n.title}
                  className={`w-full text-left p-4 rounded-2xl border flex items-start gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow ${n.readAt ? "bg-surface border-border" : "bg-plu-yellow/10 border-plu-yellow/40"}`}>
                  <span aria-hidden="true" className={`p-2.5 rounded-full shrink-0 ${isAlert(n) ? "bg-error/10 text-error" : "bg-info/10 text-info"}`}>
                    {isAlert(n) ? <ShieldAlert size={20} /> : <Info size={20} />}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex justify-between items-start gap-2">
                      <span className={`text-sm font-bold ${n.readAt ? "text-muted" : "text-text"}`}>{n.title}</span>
                      {!n.readAt && <span aria-hidden="true" className="w-2 h-2 rounded-full bg-plu-red shrink-0 mt-1.5" />}
                    </span>
                    <span className="block text-sm text-muted leading-relaxed mt-1">{n.body}</span>
                    <time dateTime={n.createdAt} className="block text-[11px] text-subtle mt-2 font-bold uppercase tracking-wider">{timeAgo(n.createdAt)}</time>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageHeader>
  );
}
