import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, PencilLine, Download, Database, Trash2, LogOut, Moon, Printer, HelpCircle, Info } from "lucide-react";
import { PLUCard } from "../components/PLUCard";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardBody } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Alert } from "../components/ui/Alert";
import { Input } from "../components/ui/Input";
import DarkModeToggle from "../components/DarkModeToggle";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";

type Panel = null | "pin" | "correct" | "delete";
const FIELDS = [
  { value: "name", label: "Full name" },
  { value: "phone", label: "Phone number" },
  { value: "email", label: "Email" },
  { value: "location", label: "District" },
  { value: "subCounty", label: "Sub-county" },
  { value: "village", label: "Village" },
];
const errMsg = (e: any, fb: string) => e?.response?.data?.error || fb;

function Row({ icon, label, hint, onClick, danger }: { icon: React.ReactNode; label: string; hint?: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick}
      className={"flex items-center gap-3 w-full p-4 text-left min-h-[56px] hover:bg-surface-alt focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-plu-ink dark:focus-visible:ring-plu-yellow " + (danger ? "text-error" : "text-text")}>
      <span aria-hidden="true" className="shrink-0">{icon}</span>
      <span className="flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </button>
  );
}

/** Account settings. Every action here calls the server or the device for real. */
export default function Settings() {
  const navigate = useNavigate();
  const logout = useAuth((s: any) => s.logout);
  const member = useAuth((s: any) => s.member);
  const [panel, setPanel] = useState<Panel>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [pins, setPins] = useState({ current: "", next: "", confirm: "" });
  const [fix, setFix] = useState({ field: "name", newValue: "", reason: "" });
  const [confirmText, setConfirmText] = useState("");
  const [formError, setFormError] = useState("");

  const open = (p: Panel) => { setPanel(p); setFormError(""); setNotice(null); };
  const digits = (v: string) => v.replace(/\D/g, "").slice(0, 6);

  async function changePin(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(pins.current) || !/^\d{6}$/.test(pins.next)) return setFormError("PINs must be exactly 6 digits.");
    if (pins.next !== pins.confirm) return setFormError("The new PINs do not match.");
    setBusy(true); setFormError("");
    try {
      await api.post("/auth/change-pin", { currentPin: pins.current, newPin: pins.next });
      setPins({ current: "", next: "", confirm: "" }); setPanel(null);
      setNotice({ tone: "success", text: "Your PIN has been changed. Use the new PIN next time you sign in." });
    } catch (err: any) {
      setFormError(err?.response?.status === 404
        ? "Changing your PIN here is not available yet. Sign out and use “Forgot PIN?” instead."
        : errMsg(err, "Could not change your PIN."));
    } finally { setBusy(false); }
  }

  async function requestCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (!fix.newValue.trim()) return setFormError("Enter the correct value.");
    setBusy(true); setFormError("");
    try {
      await api.post("/privacy/rectify", { field: fix.field, newValue: fix.newValue.trim(), reason: fix.reason.trim() || undefined });
      setFix({ field: "name", newValue: "", reason: "" }); setPanel(null);
      setNotice({ tone: "success", text: "Correction request sent. Staff will check it and update your record." });
    } catch (err) { setFormError(errMsg(err, "Could not send the correction request.")); }
    finally { setBusy(false); }
  }

  async function downloadData() {
    setBusy(true); setNotice(null);
    try {
      const { data } = await api.post("/privacy/access");
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url; a.download = `plu-my-data-${member?.pcNumber || "member"}.json`; a.click();
      URL.revokeObjectURL(url);
      setNotice({ tone: "success", text: "Your data was downloaded to this device." });
    } catch (err) { setNotice({ tone: "error", text: errMsg(err, "Could not download your data.") }); }
    finally { setBusy(false); }
  }

  async function clearOfflineData() {
    try {
      navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_USER_CACHE" });
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => k === "api-cache" || k === "pages").map(k => caches.delete(k)));
      }
      setNotice({ tone: "success", text: "Saved offline data on this device was cleared." });
    } catch { setNotice({ tone: "error", text: "Could not clear offline data." }); }
  }

  async function deleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (confirmText.trim().toUpperCase() !== "DELETE") return setFormError("Type DELETE to confirm.");
    setBusy(true); setFormError("");
    try {
      await api.post("/privacy/erase");
      logout(); navigate("/", { replace: true });
    } catch (err) { setFormError(errMsg(err, "Could not delete your data. Try again.")); setBusy(false); }
  }

  const selectCls = "w-full h-11 px-3 rounded-control bg-surface text-text border border-border focus:outline-none focus-visible:ring-2 focus-visible:ring-accent";

  return (
    <PageHeader title="Settings" description="Your card, account and privacy">
      <div className="w-full max-w-md mx-auto px-4 pt-4 pb-32 space-y-6 print:max-w-none print:p-0">
        <section aria-label="Your PLU card" className="space-y-2">
          <PLUCard member={member} variant="standard" />
          <div className="flex justify-end print:hidden">
            <Button variant="secondary" size="sm" onClick={() => window.print()}><Printer className="w-4 h-4" aria-hidden="true" /> Print or save card</Button>
          </div>
        </section>

        <div className="space-y-6 print:hidden">
          {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}

          <section aria-labelledby="h-account">
            <h2 id="h-account" className="text-xs font-bold text-muted uppercase tracking-wider mb-2 px-1">Account</h2>
            <Card className="overflow-hidden divide-y divide-border">
              <Row icon={<Lock className="w-5 h-5" />} label="Change PIN" hint="Choose a new 6-digit PIN" onClick={() => open(panel === "pin" ? null : "pin")} />
              {panel === "pin" && (
                <CardBody>
                  <form onSubmit={changePin} className="space-y-3" noValidate>
                    {formError && <Alert tone="error">{formError}</Alert>}
                    <Input id="pin-cur" label="Current PIN" type="password" inputMode="numeric" autoComplete="current-password" value={pins.current} onChange={e => setPins(p => ({ ...p, current: digits(e.target.value) }))} />
                    <Input id="pin-new" label="New PIN" type="password" inputMode="numeric" autoComplete="new-password" value={pins.next} onChange={e => setPins(p => ({ ...p, next: digits(e.target.value) }))} />
                    <Input id="pin-conf" label="Confirm new PIN" type="password" inputMode="numeric" autoComplete="new-password" value={pins.confirm} onChange={e => setPins(p => ({ ...p, confirm: digits(e.target.value) }))} />
                    <Button type="submit" className="w-full" loading={busy} disabled={busy}>Change PIN</Button>
                  </form>
                </CardBody>
              )}
              <Row icon={<PencilLine className="w-5 h-5" />} label="Correct my details" hint="Ask staff to fix your name, phone or location" onClick={() => open(panel === "correct" ? null : "correct")} />
              {panel === "correct" && (
                <CardBody>
                  <form onSubmit={requestCorrection} className="space-y-3" noValidate>
                    {formError && <Alert tone="error">{formError}</Alert>}
                    <div>
                      <label htmlFor="fix-field" className="block text-sm font-semibold text-text mb-1.5">What is wrong?</label>
                      <select id="fix-field" value={fix.field} onChange={e => setFix(f => ({ ...f, field: e.target.value }))} className={selectCls}>
                        {FIELDS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                      </select>
                    </div>
                    <Input id="fix-value" label="Correct value" value={fix.newValue} onChange={e => setFix(f => ({ ...f, newValue: e.target.value }))} maxLength={120} />
                    <Input id="fix-reason" label="Reason (optional)" value={fix.reason} onChange={e => setFix(f => ({ ...f, reason: e.target.value }))} maxLength={200} />
                    <Button type="submit" className="w-full" loading={busy} disabled={busy}>Send request</Button>
                  </form>
                </CardBody>
              )}
            </Card>
          </section>

          <section aria-labelledby="h-display">
            <h2 id="h-display" className="text-xs font-bold text-muted uppercase tracking-wider mb-2 px-1">Display</h2>
            <Card><div className="flex items-center gap-3 p-4">
              <Moon className="w-5 h-5 text-text" aria-hidden="true" />
              <span className="flex-1 text-sm font-semibold text-text">Dark mode</span>
              <DarkModeToggle className="p-2 rounded-lg border border-border text-text hover:bg-surface-alt" />
            </div></Card>
          </section>

          <section aria-labelledby="h-privacy">
            <h2 id="h-privacy" className="text-xs font-bold text-muted uppercase tracking-wider mb-2 px-1">Your data</h2>
            <Card className="overflow-hidden divide-y divide-border">
              <Row icon={<Download className="w-5 h-5" />} label="Download my data" hint="Everything PLU holds about you, as a file" onClick={downloadData} />
              <Row icon={<Database className="w-5 h-5" />} label="Clear offline data" hint="Remove saved pages and data from this phone" onClick={clearOfflineData} />
              <Row icon={<HelpCircle className="w-5 h-5" />} label="Help and questions" hint="How the app works and how your data is protected" onClick={() => navigate("/faq")} />
              <Row icon={<Trash2 className="w-5 h-5" />} label="Delete my personal data" hint="Removes your name and contact details" danger onClick={() => open(panel === "delete" ? null : "delete")} />
              {panel === "delete" && (
                <CardBody>
                  <form onSubmit={deleteAccount} className="space-y-3" noValidate>
                    <Alert tone="warning" title="This cannot be undone">Your name, phone, email, photo, ID number and address are erased and you are signed out.</Alert>
                    {formError && <Alert tone="error">{formError}</Alert>}
                    <Input id="del-confirm" label="Type DELETE to confirm" value={confirmText} onChange={e => setConfirmText(e.target.value)} autoComplete="off" />
                    <Button type="submit" variant="danger" className="w-full" loading={busy} disabled={busy}>Delete my personal data</Button>
                  </form>
                </CardBody>
              )}
            </Card>
          </section>

          <Button variant="secondary" className="w-full" onClick={() => { logout(); navigate("/", { replace: true }); }}>
            <LogOut className="w-4 h-4" aria-hidden="true" /> Sign out
          </Button>
          <p className="flex items-center justify-center gap-1 text-xs text-muted"><Info className="w-3 h-3" aria-hidden="true" /> PLU Mobi</p>
        </div>
      </div>
    </PageHeader>
  );
}
