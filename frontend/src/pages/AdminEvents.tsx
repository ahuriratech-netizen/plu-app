import { useEffect, useState } from "react";
import { Calendar, MapPin, Plus, Trash2, Users, X } from "lucide-react";
import { api } from "../lib/api";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardBody } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";

type Ev = { id: string; title: string; description: string; location: string; startAt: string; endAt?: string | null; _count?: { rsvps: number } };
const EMPTY = { title: "", description: "", location: "", startAt: "", endAt: "" };

const fmtDate = (iso: string) => new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const errText = (e: any, fb: string) => e?.response?.status === 403 ? "Your account needs reviewer access to manage events." : (e?.response?.data?.error || fb);

/** Create, list and delete party events (GET /events/all, POST /events, DELETE /events/:id). */
export default function AdminEvents() {
  const [events, setEvents] = useState<Ev[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  function load() {
    setLoading(true); setError("");
    api.get("/events/all")
      .then(r => setEvents(r.data?.events || []))
      .catch(e => setError(errText(e, "Could not load events.")))
      .finally(() => setLoading(false));
  }
  useEffect(load, []);

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim() || !form.location.trim() || !form.startAt) { setFormError("Title, description, location and start time are required."); return; }
    if (form.endAt && form.endAt < form.startAt) { setFormError("End time must be after the start time."); return; }
    setSaving(true); setFormError("");
    try {
      await api.post("/events", { ...form, startAt: new Date(form.startAt).toISOString(), endAt: form.endAt ? new Date(form.endAt).toISOString() : null });
      setNotice("Event created."); setOpen(false); setForm(EMPTY); load();
    } catch (err) { setFormError(errText(err, "Could not create the event.")); }
    finally { setSaving(false); }
  }

  async function remove(ev: Ev) {
    if (!window.confirm(`Delete "${ev.title}"? Members' RSVPs will also be removed.`)) return;
    try { await api.delete("/events/" + ev.id); setNotice("Event deleted."); load(); }
    catch (err) { setError(errText(err, "Could not delete the event.")); }
  }

  const now = Date.now();

  return (
    <div className="animate-page-in max-w-2xl mx-auto px-4 pt-4 pb-28">
      <PageHeader icon={<Calendar className="w-5 h-5" />} title="Manage Events" description="Create and track rallies, meetings and drives."
        actions={<Button size="md" onClick={() => { setOpen(true); setFormError(""); }}><Plus className="w-4 h-4" aria-hidden="true" /> New event</Button>} />

      {notice && <div className="mb-4"><Alert tone="success">{notice}</Alert></div>}

      {open && (
        <Card className="mb-4"><CardBody>
          <form onSubmit={create} className="space-y-3" noValidate>
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-text">New event</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close form" className="p-2 rounded-full hover:bg-surface-alt"><X className="w-4 h-4" /></button>
            </div>
            {formError && <Alert tone="error">{formError}</Alert>}
            <Input id="ev-title" label="Title" value={form.title} onChange={set("title")} maxLength={120} required />
            <div>
              <label htmlFor="ev-desc" className="block text-sm font-semibold text-text mb-1.5">Description</label>
              <textarea id="ev-desc" value={form.description} onChange={set("description")} maxLength={1000} rows={3} required
                className="w-full px-3 py-2 rounded-control bg-surface text-text border border-border focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
            </div>
            <Input id="ev-loc" label="Location" value={form.location} onChange={set("location")} maxLength={120} required />
            <div className="grid sm:grid-cols-2 gap-3">
              <Input id="ev-start" label="Starts" type="datetime-local" value={form.startAt} onChange={set("startAt")} required />
              <Input id="ev-end" label="Ends (optional)" type="datetime-local" value={form.endAt} onChange={set("endAt")} />
            </div>
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving} disabled={saving}>{saving ? "Creating…" : "Create event"}</Button>
            </div>
          </form>
        </CardBody></Card>
      )}

      {loading && <SkeletonList rows={4} label="Loading events" />}
      {!loading && error && <Card><CardBody><Alert tone="error">{error}</Alert><div className="mt-3"><Button variant="secondary" size="sm" onClick={load}>Try again</Button></div></CardBody></Card>}
      {!loading && !error && events.length === 0 && (
        <Card><CardBody><EmptyState icon={<Calendar className="w-7 h-7" />} title="No events yet" description="Create the first event so members can see it and RSVP." /></CardBody></Card>
      )}
      {!loading && !error && events.length > 0 && (
        <ul className="space-y-3">
          {events.map(ev => {
            const past = new Date(ev.endAt || ev.startAt).getTime() < now;
            return (
              <li key={ev.id}>
                <Card><CardBody>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h3 className="font-bold text-text">{ev.title}</h3>
                        <Badge tone={past ? "neutral" : "success"}>{past ? "Past" : "Upcoming"}</Badge>
                      </div>
                      <p className="text-sm text-muted mb-2">{ev.description}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-subtle">
                        <span className="flex items-center gap-1"><Calendar aria-hidden="true" className="w-3 h-3" /> <time dateTime={ev.startAt}>{fmtDate(ev.startAt)}</time></span>
                        <span className="flex items-center gap-1"><MapPin aria-hidden="true" className="w-3 h-3" /> {ev.location}</span>
                        <span className="flex items-center gap-1"><Users aria-hidden="true" className="w-3 h-3" /> {ev._count?.rsvps ?? 0} RSVPs</span>
                      </div>
                    </div>
                    <button type="button" onClick={() => remove(ev)} aria-label={`Delete ${ev.title}`} className="p-2 rounded-lg text-error hover:bg-error/10 shrink-0"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </CardBody></Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
