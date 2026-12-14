import { useState, useEffect, useRef } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Search, CheckCircle, XCircle, Shield } from "lucide-react";
import { PLUCard } from "../components/PLUCard";
import { api , apiFetch} from "../lib/apiBase";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardBody } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";

export default function Verify() {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [err, setErr] = useState("");
  const [searchParams] = useSearchParams();
  const formRef = useRef<HTMLFormElement>(null);

  // QR codes link to /verify/{pcNumber}; older links use ?code=
  const params = useParams();
  useEffect(() => {
    const code = params.code || searchParams.get("code");
    if (code && !query) {
      setQuery(code.toUpperCase());
      setTimeout(() => { if (formRef.current) formRef.current.requestSubmit(); }, 100);
    }
  }, []);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setBusy(true); setResult(null); setErr("");
    try {
      const r = await apiFetch("/verify/" + query.toUpperCase().trim());
      if (!r.ok && r.status !== 404) throw new Error("service");
      const data = await r.json();
      if (!data.found) setErr("No member or officer found with that identifier.");
      else setResult(data);
    } catch {
      setErr("Verification is not available right now. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 pt-2 pb-28 animate-page-in">
      <PageHeader title="Verification" description="Enter a PC Number or PO Number to verify." />
      <form ref={formRef} onSubmit={search} className="flex flex-col sm:flex-row gap-3 mb-4">
        <Input aria-label="PC or PO number to verify" value={query} onChange={e => setQuery(e.target.value)} placeholder="PC-100001 or PO-10001" className="flex-1 font-mono uppercase h-14" required />
        <Button type="submit" disabled={busy} loading={busy} className="h-14 px-8">
          {!busy && <Search className="w-5 h-5" />} Verify
        </Button>
      </form>

      {err && (
        <div className="p-4 bg-error/10 text-error border border-error/30 rounded-card text-sm flex items-center gap-3 animate-fade-in">
          <XCircle className="w-5 h-5 shrink-0" /> <span className="font-semibold">{err}</span>
        </div>
      )}

      {result && (
        <Card className="border-2 border-success/30 bg-success/5 animate-slide-up">
          <CardBody className="space-y-4">
            <div className="flex items-center gap-3 text-success font-extrabold text-xl border-b border-success/20 pb-4">
              <CheckCircle className="w-7 h-7" /> VERIFIED {result.type}
            </div>
            {result.member && <PLUCard member={result.member} variant="standard" />}
            {result.officer && (
              <div className="bg-surface rounded-card p-5 space-y-3 border border-info/30">
                <div className="flex items-center gap-2 text-info font-bold text-sm"><Shield className="w-4 h-4" /> OFFICER</div>
                <div className="flex items-start gap-3">
                  <div className="w-14 h-14 bg-info/10 rounded-full flex items-center justify-center shrink-0"><Shield className="w-7 h-7 text-info" /></div>
                  <div><p className="font-extrabold text-text text-lg truncate">{result.officer.name}</p><p className="font-mono text-sm text-muted">{result.officer.poNumber}</p><p className="text-sm text-muted">{result.officer.role}</p></div>
                </div>
              </div>
            )}
            <Button variant="secondary" onClick={() => { setResult(null); setQuery(""); }} className="w-full">Verify Another</Button>
          </CardBody>
        </Card>
      )}
    </div>
  );
}






