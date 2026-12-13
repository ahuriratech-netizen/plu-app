import { useState } from "react";
import { api } from "../lib/api";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardBody } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { Alert } from "../components/ui/Alert";

const PC_RE = /^PC-\d{4,}$/;

export default function AdminPointsAward() {
  const [pc, setPc] = useState("");
  const [points, setPoints] = useState(10);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const pcNorm = pc.trim().toUpperCase();
  const pcError = pc && !PC_RE.test(pcNorm) ? "Use the format PC-100001" : "";
  const pointsError = !Number.isInteger(points) || points < 1 || points > 1000 ? "Enter a whole number from 1 to 1000" : "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pcError || pointsError || !pcNorm) return;
    setBusy(true); setResult(null);
    try {
      await api.post("/admin/points/award", { pcNumber: pcNorm, points, reason: reason.trim() });
      setResult({ ok: true, text: `Awarded ${points} points to ${pcNorm}.` });
      setPc(""); setReason(""); setPoints(10);
    } catch (err: any) {
      setResult({ ok: false, text: err?.response?.data?.error || "Could not award points. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 sm:px-6 pb-28">
      <PageHeader title="Award Points" description="Grant recognition points to a member." />
      <Card className="w-full max-w-md md:max-w-lg">
        <CardBody>
          <form onSubmit={submit} className="space-y-4" noValidate aria-busy={busy}>
            <Input id="award-pc" label="Member PC number" placeholder="PC-100001" autoComplete="off"
              value={pc} onChange={e => setPc(e.target.value)} error={pcError} required className="font-mono uppercase" />
            <Input id="award-points" label="Points" type="number" inputMode="numeric" min={1} max={1000}
              value={Number.isNaN(points) ? "" : points} onChange={e => setPoints(e.target.valueAsNumber)}
              error={pointsError} hint="1 to 1000 per award" required />
            <Input id="award-reason" label="Reason" placeholder="e.g. Recruitment drive"
              value={reason} onChange={e => setReason(e.target.value)} required />
            <Button type="submit" className="w-full" loading={busy} disabled={!pcNorm || !!pcError || !!pointsError || !reason.trim()}>
              {busy ? "Awarding…" : "Award points"}
            </Button>
          </form>
          {result && (
            <div className="mt-4" aria-live="polite">
              <Alert tone={result.ok ? "success" : "error"}>{result.text}</Alert>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
