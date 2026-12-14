import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Search, UserCog, Plus, Pencil, X } from "lucide-react";
import { api } from "../lib/api";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardBody } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Alert } from "../components/ui/Alert";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";

type Officer = {
  id: string; poNumber: string; name: string; role: string; level: string;
  region?: string | null; district?: string | null; status: string;
  phone?: string | null; email?: string | null; publicContact?: boolean;
};
type Form = { name: string; poNumber: string; role: string; level: string; region: string; district: string; phone: string; email: string; status: string; publicContact: boolean };

const EMPTY: Form = { name: "", poNumber: "", role: "", level: "district", region: "", district: "", phone: "", email: "", status: "ACTIVE", publicContact: false };
const REGIONS = ["Central", "Eastern", "Northern", "Western", "Diaspora"];
const selectCls = "w-full h-11 px-3 rounded-control bg-surface text-text border border-border focus:outline-none focus-visible:ring-2 focus-visible:ring-accent";

function errText(e: any, fallback: string) {
  if (e?.response?.status === 403) return "Your account does not have permission to manage officers (reviewer access is required).";
  return e?.response?.data?.error || fallback;
}

/** Officer register management: list, add, edit and retire officers (GET/POST/PATCH/DELETE /officers). */
export default function AdminOfficers() {
  const navigate = useNavigate();
  const [officers, setOfficers] = useState<Officer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("all");
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  function load() {
    setLoading(true); setError("");
    api.get("/officers/admin/all", { params: { limit: 200 } })
      .then(r => setOfficers(r.data?.officers || []))
      .catch(e => setError(errText(e, "Could not load officers.")))
      .finally(() => setLoading(false));
  }
  useEffect(load, []);

  const filtered = useMemo(() => officers.filter(o => {
    if (level !== "all" && (o.level || "").toLowerCase() !== level) return false;
    const hay = [o.name, o.poNumber, o.role, o.district, o.region].filter(Boolean).join(" ").toLowerCase();
    return !search || hay.includes(search.toLowerCase());
  }), [officers, search, level]);

  function openNew() { setForm(EMPTY); setFormError(""); setEditing("new"); }
  function openEdit(o: Officer) {
    setForm({ name: o.name, poNumber: o.poNumber, role: o.role, level: o.level || "district", region: o.region || "", district: o.district || "",
      phone: o.phone || "", email: o.email || "", status: o.status || "ACTIVE", publicContact: !!o.publicContact });
    setFormError(""); setEditing(o.id);
  }
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.role.trim() || !form.poNumber.trim()) { setFormError("Name, role and PO number are required."); return; }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) { setFormError("Enter a valid email address."); return; }
    setSaving(true); setFormError("");
    const body = { ...form, name: form.name.trim(), role: form.role.trim(), poNumber: form.poNumber.trim().toUpperCase(), location: form.district || form.region };
    try {
      if (editing === "new") await api.post("/officers", body);
      else await api.patch("/officers/" + editing, body);
      setNotice(editing === "new" ? "Officer added." : "Officer updated.");
      setEditing(null); load();
    } catch (err) { setFormError(errText(err, "Could not save the officer.")); }
    finally { setSaving(false); }
  }

  async function retire(o: Officer) {
    if (!window.confirm(`Retire ${o.name}? They will be removed from the public directory.`)) return;
    try { await api.delete("/officers/" + o.id); setNotice(`${o.name} retired.`); load(); }
    catch (err) { setError(errText(err, "Could not retire the officer.")); }
  }

  const statusTone = (s: string) => s === "ACTIVE" ? "success" as const : s === "RETIRED" ? "neutral" as const : "warning" as const;

  return (
    <div className="animate-page-in max-w-3xl mx-auto px-4 pt-4 pb-28">
      <PageHeader
        icon={<UserCog className="w-6 h-6" />}
        title="Officers Management"
        description="Add, edit and retire national, regional and district officers"
        actions={<>
          <Button variant="secondary" size="md" onClick={() => navigate("/admin")}><ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back</Button>
          <Button size="md" onClick={openNew}><Plus className="w-4 h-4" aria-hidden="true" /> Add officer</Button>
        </>}
      />

      {notice && <div className="mb-4"><Alert tone="success">{notice}</Alert></div>}

      {editing && (
        <Card className="mb-4"><CardBody>
          <form onSubmit={save} className="space-y-3" noValidate>
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-text">{editing === "new" ? "Add officer" : "Edit officer"}</h2>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close form" className="p-2 rounded-full hover:bg-surface-alt"><X className="w-4 h-4" /></button>
            </div>
            {formError && <Alert tone="error">{formError}</Alert>}
            <div className="grid sm:grid-cols-2 gap-3">
              <Input id="of-name" label="Full name" value={form.name} onChange={set("name")} maxLength={80} required />
              <Input id="of-po" label="PO number" value={form.poNumber} onChange={set("poNumber")} maxLength={30} required />
              <Input id="of-role" label="Role / title" value={form.role} onChange={set("role")} maxLength={80} required />
              <div>
                <label htmlFor="of-level" className="block text-sm font-semibold text-text mb-1.5">Level</label>
                <select id="of-level" value={form.level} onChange={set("level")} className={selectCls}>
                  <option value="national">National</option><option value="regional">Regional</option><option value="district">District</option>
                </select>
              </div>
              <div>
                <label htmlFor="of-region" className="block text-sm font-semibold text-text mb-1.5">Region</label>
                <select id="of-region" value={form.region} onChange={set("region")} className={selectCls}>
                  <option value="">Select region</option>{REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <Input id="of-district" label="District" value={form.district} onChange={set("district")} maxLength={60} />
              <Input id="of-phone" label="Phone" type="tel" value={form.phone} onChange={set("phone")} maxLength={20} />
              <Input id="of-email" label="Email" type="email" value={form.email} onChange={set("email")} maxLength={120} />
              <div>
                <label htmlFor="of-status" className="block text-sm font-semibold text-text mb-1.5">Status</label>
                <select id="of-status" value={form.status} onChange={set("status")} className={selectCls}>
                  <option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option><option value="RETIRED">Retired</option>
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-text">
              <input type="checkbox" checked={form.publicContact} onChange={set("publicContact")} className="w-4 h-4" />
              Show phone and email in the public directory
            </label>
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" loading={saving} disabled={saving}>{saving ? "Saving…" : "Save officer"}</Button>
            </div>
          </form>
        </CardBody></Card>
      )}

      <Card className="mb-4"><CardBody>
        <div className="relative mb-3">
          <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-subtle pointer-events-none" />
          <input type="search" aria-label="Search officers" placeholder="Search officers..." value={search} onChange={e => setSearch(e.target.value)}
            className="w-full h-11 pl-10 pr-3 bg-surface border border-border rounded-control text-sm text-text placeholder:text-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by level">
          {["all", "national", "regional", "district"].map(lv => (
            <button key={lv} type="button" onClick={() => setLevel(lv)} aria-pressed={level === lv}
              className={"px-3 py-1.5 min-h-[32px] rounded-full text-xs font-bold capitalize transition " + (level === lv ? "bg-plu-ink text-white dark:bg-plu-yellow dark:text-plu-ink" : "bg-surface-alt text-muted hover:bg-border")}>
              {lv === "all" ? "All levels" : lv}
            </button>
          ))}
        </div>
      </CardBody></Card>

      {loading && <SkeletonList rows={5} label="Loading officers" />}
      {!loading && error && <Card><CardBody><Alert tone="error">{error}</Alert><div className="mt-3"><Button variant="secondary" size="sm" onClick={load}>Try again</Button></div></CardBody></Card>}
      {!loading && !error && filtered.length === 0 && (
        <Card><CardBody><EmptyState icon={<UserCog className="w-7 h-7" />} title={officers.length ? "No officers match your filters" : "No officers yet"}
          description={officers.length ? undefined : "Add the party's officers so they appear in the public directory."}
          action={!officers.length ? <Button size="sm" onClick={openNew}><Plus className="w-4 h-4" aria-hidden="true" /> Add officer</Button> : undefined} /></CardBody></Card>
      )}
      {!loading && !error && filtered.length > 0 && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Officers ({filtered.length})</caption>
              <thead className="bg-surface-alt">
                <tr>{["PO #", "Name", "Role", "Level", "District", "Status", ""].map((h, i) =>
                  <th key={i} scope="col" className="text-left p-3 font-bold text-muted">{h || <span className="sr-only">Actions</span>}</th>)}</tr>
              </thead>
              <tbody>
                {filtered.map(o => (
                  <tr key={o.id} className="border-t border-border">
                    <td className="p-3 font-mono text-xs text-muted">{o.poNumber}</td>
                    <td className="p-3 font-bold text-text">{o.name}</td>
                    <td className="p-3 text-muted">{o.role}</td>
                    <td className="p-3 capitalize text-muted">{o.level}</td>
                    <td className="p-3 text-muted">{o.district || o.region || "—"}</td>
                    <td className="p-3"><Badge tone={statusTone(o.status)}>{o.status}</Badge></td>
                    <td className="p-3 whitespace-nowrap">
                      <button type="button" onClick={() => openEdit(o)} aria-label={`Edit ${o.name}`} className="p-2 rounded-lg hover:bg-surface-alt text-text"><Pencil className="w-4 h-4" /></button>
                      {o.status !== "RETIRED" && <button type="button" onClick={() => retire(o)} className="ml-1 px-2 py-1 rounded-lg text-xs font-bold text-error hover:bg-error/10">Retire</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
