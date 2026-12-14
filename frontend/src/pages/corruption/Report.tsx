import { useState } from "react";
import { api } from "../../lib/api";
import { AlertTriangle, CheckCircle, Copy, Shield, ChevronRight, ChevronLeft, Upload, FileText, X, Lock, Eye, Info } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card, CardBody } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";

const CATEGORIES = [
  { value: "BRIBERY", label: "Bribery / Kickbacks" },
  { value: "NEPOTISM", label: "Nepotism / Favouritism" },
  { value: "EMBEZZLEMENT", label: "Embezzlement" },
  { value: "ABUSE_OF_OFFICE", label: "Abuse of Office" },
  { value: "PROCUREMENT_FRAUD", label: "Procurement Fraud" },
  { value: "EXTORTION", label: "Extortion" },
  { value: "SEXUAL_HARASSMENT", label: "Sexual Harassment" },
  { value: "ELECTORAL_FRAUD", label: "Electoral Fraud" },
  { value: "OTHER", label: "Other" },
];

const SEVERITIES = [
  { value: "LOW", label: "Low — Minor issue" },
  { value: "MEDIUM", label: "Medium — Affects several people" },
  { value: "HIGH", label: "High — Significant harm" },
  { value: "CRITICAL", label: "Critical — Urgent, high public interest" },
];

const DISTRICTS = ["Kampala","Wakiso","Mukono","Gulu","Lira","Arua","Mbale","Jinja","Soroti","Mbarara","Masaka","Hoima","Fort Portal","Kitgum","Rukungiri"];

export default function CorrReport() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ category: "", severity: "MEDIUM", description: "", location: "", region: "", isAnonymous: true, reporterName: "", reporterPhone: "", consentGiven: false, website: "" });
  const [busy, setBusy] = useState(false);
  const [trackingCode, setTrackingCode] = useState("");
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);

  function next() { setErr(""); if (validateStep()) setStep(s => s + 1); }
  function back() { setErr(""); setStep(s => s - 1); }

  function validateStep() {
    if (step === 1) { if (!form.category) { setErr("Select a category."); return false; } if (!form.severity) { setErr("Select a severity."); return false; } }
    if (step === 2) { if (form.description.trim().length < 30) { setErr("Description must be at least 30 characters."); return false; } if (!form.location) { setErr("Select the district."); return false; } }
    return true;
  }

  async function submit() {
    if (!form.consentGiven) { setErr("You must agree to the declaration."); return; }
    if (!form.isAnonymous && (!form.reporterName.trim() || !form.reporterPhone.trim())) { setErr("Enter your name and phone number, or choose to report anonymously."); return; }
    setBusy(true); setErr("");
    try {
      // The server's "category" is the reporting mode; corruption type and severity travel with the text.
      const typeLabel = CATEGORIES.find(c => c.value === form.category)?.label || form.category;
      const sevLabel = (SEVERITIES.find(x => x.value === form.severity)?.label || form.severity).split(" — ")[0];
      const summary = `Type: ${typeLabel} · Severity: ${sevLabel}`;
      const payload: any = {
        category: form.isAnonymous ? "ANONYMOUS" : "STRAIGHTFORWARD",
        description: `[${summary}]\n\n${form.description.trim()}`,
        evidenceNote: summary,
        location: form.location, region: form.region || undefined, isAnonymous: form.isAnonymous, website: form.website,
      };
      if (!form.isAnonymous) { payload.reporterName = form.reporterName; payload.reporterPhone = form.reporterPhone; }
      const res = await api.post("/corruption", payload);
      setTrackingCode(res.data.trackingCode || res.data.code || "");
    } catch (ex: any) { setErr(ex.response?.data?.error || "Failed to submit."); }
    finally { setBusy(false); }
  }

  if (trackingCode) return (
    <div className="max-w-md mx-auto px-4 pt-2 pb-28 animate-page-in">
      <Card className="border-2 border-success/30 bg-success/5">
        <CardBody className="text-center space-y-4 p-8">
          <CheckCircle className="w-16 h-16 text-success mx-auto" />
          <h2 className="text-2xl font-black text-text">Report Submitted</h2>
          <p className="text-muted">Your report has been securely recorded.</p>
          <div className="bg-black text-brand-yellow p-4 rounded-card">
            <p className="text-xs uppercase tracking-wider mb-2 font-bold">Tracking Code</p>
            <div className="flex items-center justify-center gap-2">
              <span className="font-mono text-2xl font-bold">{trackingCode}</span>
              <button onClick={() => { navigator.clipboard?.writeText(trackingCode); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className="p-2 hover:bg-white/10 rounded">
                {copied ? <CheckCircle className="w-5 h-5 text-success" /> : <Copy className="w-5 h-5" />}
              </button>
            </div>
          </div>
          <div className="bg-warning/10 border border-warning/30 rounded-card p-3 text-xs text-warning text-left">
            <p className="font-bold mb-1 flex items-center gap-2"><Shield className="w-4 h-4" /> IMPORTANT</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>Write this code down or take a screenshot</li>
              <li>We cannot recover it if lost</li>
              <li>Use it at /corruption/track to see progress</li>
            </ul>
          </div>
          <div className="flex gap-2">
            <a href="/corruption/track" className="flex-1 py-2.5 bg-accent text-[var(--plu-accent-contrast)] font-bold rounded-control text-center">Track Report</a>
            <a href="/dashboard" className="flex-1 py-2.5 bg-surface-alt text-text font-bold rounded-control text-center">Back</a>
          </div>
        </CardBody>
      </Card>
    </div>
  );

  return (
    <div className="max-w-md mx-auto px-4 pt-2 pb-28 animate-page-in">
      <PageHeader title="Report Corruption" description="Your identity is protected. Encrypted under whistleblower standards." />

      <Card className="mb-4"><CardBody className="p-3">
        <div className="flex items-center justify-between text-xs font-bold">
          {[1,2,3].map(n => (
            <div key={n} className="flex items-center flex-1">
              <div className={"w-8 h-8 rounded-full flex items-center justify-center " + (step >= n ? "bg-accent text-[var(--plu-accent-contrast)]" : "bg-surface-alt text-subtle")}>
                {step > n ? <CheckCircle className="w-5 h-5" /> : n}
              </div>
              {n < 3 && <div className={"flex-1 h-0.5 mx-1 " + (step > n ? "bg-accent" : "bg-surface-alt")} />}
            </div>
          ))}
        </div>
        <p className="text-center text-xs text-muted mt-2">{step === 1 ? "Category & Severity" : step === 2 ? "Description & Location" : "Review & Submit"}</p>
      </CardBody></Card>

      {err && <div className="p-3 bg-error/10 text-error rounded-card text-sm border border-error/30 mb-4">{err}</div>}

      <Card>
        <CardBody className="space-y-4">
          {step === 1 && (<>
            <div><label className="text-xs font-bold text-text">Category *</label>
              <select aria-label="Category" className="w-full h-11 mt-1 px-3 bg-surface border border-border rounded-control text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                <option value="">Select type...</option>
                {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div><label className="text-xs font-bold text-text">Severity *</label>
              <div className="space-y-2 mt-1">{SEVERITIES.map(s => (
                <label key={s.value} className={"flex items-start gap-2 p-3 rounded-card border cursor-pointer " + (form.severity === s.value ? "border-accent bg-accent/5" : "border-border")}>
                  <input type="radio" name="severity" value={s.value} checked={form.severity === s.value} onChange={e => setForm({ ...form, severity: e.target.value })} className="w-4 h-4 mt-0.5 accent-accent" />
                  <span className="text-sm text-text">{s.label}</span>
                </label>
              ))}</div>
            </div>
          </>)}

          {step === 2 && (<>
            <div><label className="text-xs font-bold text-text">What happened? *</label>
              <textarea aria-label="What happened?" className="w-full mt-1 px-3 py-2 bg-surface border border-border rounded-control text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" rows={6} maxLength={2000} placeholder="Describe the incident. Minimum 30 characters." value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              <p className="text-xs text-subtle mt-1">{form.description.length}/2000</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div><label className="text-xs font-bold text-text">District *</label>
                <select aria-label="District" className="w-full h-11 mt-1 px-3 bg-surface border border-border rounded-control text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })}>
                  <option value="">Select district...</option>
                  {DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div><label className="text-xs font-bold text-text">Region</label>
                <select aria-label="Region" className="w-full h-11 mt-1 px-3 bg-surface border border-border rounded-control text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" value={form.region} onChange={e => setForm({ ...form, region: e.target.value })}>
                  <option value="">Select region...</option>
                  <option value="Central">Central</option><option value="Eastern">Eastern</option><option value="Northern">Northern</option><option value="Western">Western</option>
                </select>
              </div>
            </div>
          </>)}

          {step === 3 && (<>
            <div className="bg-info/10 border border-info/30 rounded-card p-3">
              <p className="text-sm text-info flex items-start gap-2"><Shield className="w-5 h-5 shrink-0 mt-0.5" /><span><strong>Anonymous by default.</strong> We won't ask for your name, phone, or NIN.</span></p>
            </div>
            <div className="space-y-2 text-sm bg-surface-alt rounded-card p-4">
              <div className="flex justify-between"><span className="text-muted">Category:</span><span className="font-bold text-text">{CATEGORIES.find(c => c.value === form.category)?.label}</span></div>
              <div className="flex justify-between"><span className="text-muted">Severity:</span><span className="font-bold text-text">{SEVERITIES.find(s => s.value === form.severity)?.label}</span></div>
              <div className="flex justify-between"><span className="text-muted">District:</span><span className="font-bold text-text">{form.location}</span></div>
            </div>
            <div className="bg-surface-alt rounded-card p-4 text-sm"><p className="text-xs font-bold text-muted uppercase mb-1">Description</p><p className="text-text whitespace-pre-wrap">{form.description}</p></div>
            <label className="flex items-start gap-2 p-3 rounded-card border border-border cursor-pointer">
              <input type="checkbox" checked={form.consentGiven} onChange={e => setForm({ ...form, consentGiven: e.target.checked })} className="w-4 h-4 mt-0.5 accent-accent" />
              <span className="text-xs text-muted leading-relaxed">I declare that the information provided is true.</span>
            </label>
            <input type="text" name="website" aria-hidden="true" tabIndex={-1} autoComplete="off" style={{ position: "absolute", left: "-9999px" }} value={form.website} onChange={e => setForm({ ...form, website: e.target.value })} />
          </>)}

          <div className="flex gap-2 pt-3 border-t border-border">
            {step > 1 && <Button variant="secondary" onClick={back} disabled={busy}><ChevronLeft className="w-4 h-4" /> Back</Button>}
            {step < 3 && <Button onClick={next} className="flex-1">Continue <ChevronRight className="w-4 h-4" /></Button>}
            {step === 3 && <Button variant="danger" onClick={submit} disabled={busy || !form.consentGiven} loading={busy} className="flex-1">{!busy && <Lock className="w-4 h-4" />}{busy ? "Submitting..." : "Submit Report"}</Button>}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}



