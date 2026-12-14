import { useState } from "react";
import { Upload, FileDown } from "lucide-react";
import { api } from "../lib/api";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardBody } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Alert } from "../components/ui/Alert";

type Preview = { total: number; willCreate: number; duplicateCount: number; invalidCount: number; preview: { invalid: { row: number; reason: string }[] } };
type Result = { created: number; updated: number; skipped: number; errors: { row: number; error: string }[] };

const TEMPLATE = "name,phone,email,district,role\n";

function errText(e: any) {
  const s = e?.response?.status;
  if (s === 404) return "Bulk import is not switched on yet on the live server. It will work after the next server update.";
  if (s === 403) return "Only party administrators can import members.";
  return e?.response?.data?.error || "The import failed. Check the file and try again.";
}

/** CSV member import: preview first, then import (POST /members/bulk-import[/preview]). */
export default function AdminBulkImport() {
  const [file, setFile] = useState<File | null>(null);
  const [merge, setMerge] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([TEMPLATE], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = "plu-member-import-template.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  async function send(path: string) {
    if (!file) { setError("Choose a CSV file first."); return null; }
    const fd = new FormData(); fd.append("file", file); fd.append("merge", String(merge));
    setBusy(true); setError("");
    try { return (await api.post(path, fd)).data; }
    catch (e) { setError(errText(e)); return null; }
    finally { setBusy(false); }
  }

  return (
    <div className="animate-page-in max-w-xl mx-auto px-4 pt-4 pb-28">
      <PageHeader icon={<Upload className="w-5 h-5" />} title="Bulk Member Import" description="Add many members at once from a spreadsheet (CSV)." />

      <Card className="mb-4"><CardBody className="space-y-4">
        <ol className="list-decimal pl-5 text-sm text-muted space-y-1">
          <li>Download the template and fill in one member per row. Name and phone are required.</li>
          <li>Upload the file and check the preview.</li>
          <li>Confirm the import. Imported members are set to “Tentative” and choose their own PIN with “Forgot PIN”.</li>
        </ol>
        <Button variant="secondary" size="sm" onClick={downloadTemplate}><FileDown className="w-4 h-4" aria-hidden="true" /> Download template</Button>

        <div>
          <label htmlFor="csv" className="block text-sm font-semibold text-text mb-1.5">CSV file</label>
          <input id="csv" type="file" accept=".csv,text/csv"
            onChange={e => { setFile(e.target.files?.[0] || null); setPreview(null); setResult(null); setError(""); }}
            className="block w-full text-sm text-text file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-plu-yellow file:text-plu-ink file:font-bold" />
        </div>
        <label className="flex items-center gap-2 text-sm text-text">
          <input type="checkbox" checked={merge} onChange={e => setMerge(e.target.checked)} className="w-4 h-4" />
          Update members whose phone number already exists
        </label>
        {error && <Alert tone="error">{error}</Alert>}
        <Button onClick={async () => { const p = await send("/members/bulk-import/preview"); if (p) { setPreview(p); setResult(null); } }} disabled={!file || busy} loading={busy && !preview}>
          Preview import
        </Button>
      </CardBody></Card>

      {preview && !result && (
        <Card className="mb-4"><CardBody className="space-y-3">
          <h2 className="font-bold text-text">Preview</h2>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="text-muted">Rows in file</dt><dd className="font-bold text-text tabular-nums">{preview.total}</dd>
            <dt className="text-muted">New members</dt><dd className="font-bold text-text tabular-nums">{preview.willCreate}</dd>
            <dt className="text-muted">Phone already registered</dt><dd className="font-bold text-text tabular-nums">{preview.duplicateCount}</dd>
            <dt className="text-muted">Rows with errors</dt><dd className="font-bold text-text tabular-nums">{preview.invalidCount}</dd>
          </dl>
          {preview.preview?.invalid?.length > 0 && (
            <ul className="text-xs text-error list-disc pl-5">{preview.preview.invalid.slice(0, 10).map(r => <li key={r.row}>Row {r.row}: {r.reason}</li>)}</ul>
          )}
          <Button onClick={async () => { const r = await send("/members/bulk-import"); if (r) setResult(r); }} disabled={busy || preview.willCreate + (merge ? preview.duplicateCount : 0) === 0} loading={busy}>
            Import {preview.willCreate} member{preview.willCreate === 1 ? "" : "s"}
          </Button>
        </CardBody></Card>
      )}

      {result && (
        <Alert tone={result.errors.length ? "warning" : "success"} title="Import finished">
          Created {result.created}, updated {result.updated}, skipped {result.skipped}.
          {result.errors.length > 0 && ` ${result.errors.length} row(s) had errors.`}
        </Alert>
      )}
    </div>
  );
}
