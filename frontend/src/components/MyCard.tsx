import { useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Download, FileText, Image as ImageIcon, PenLine, Printer, Trash2 } from "lucide-react";
import { PLUCard } from "./PLUCard";
import { SignaturePad } from "./SignaturePad";
import { clearSignature, saveSignature, useLocalSignature } from "../lib/signature";

/**
 * The signed-in member's own card with its tools: sign, download (PDF / PNG) and print.
 * Used on the Dashboard (hero) and in Settings.
 */
export function MyCard({ member, variant = "standard" }: { member: any; variant?: "standard" | "hero" }) {
  const pc: string | null = member?.pcNumber || member?.memberNumber || null;
  const local = useLocalSignature(pc);
  const [signing, setSigning] = useState(false);
  const [busy, setBusy] = useState<null | "pdf" | "png">(null);
  const signed = Boolean(local || member?.signaturePath || member?.signatureUrl);

  async function onSave(dataUrl: string) {
    if (!pc) return;
    const synced = await saveSignature(pc, dataUrl);
    if (synced) toast.success("Signature saved to your card.");
    else toast("Signature saved on this device. It will be added to your account when the server is reachable.");
  }

  async function download(format: "pdf" | "png") {
    setBusy(format);
    try {
      const { downloadCard } = await import("../lib/cardExport");
      await downloadCard(member, local, format);
      toast.success(format === "pdf" ? "Card downloaded as a print-ready PDF." : "Card downloaded as an image.");
    } catch {
      toast.error("Could not create the download. Please try again, or use Print.");
    } finally { setBusy(null); }
  }

  async function removeSignature() {
    if (!pc || !window.confirm("Remove your signature from your card?")) return;
    await clearSignature(pc);
    toast("Signature removed.");
  }

  const btn = "inline-flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-xl text-sm font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-plu-red disabled:opacity-50 motion-safe:transition-transform motion-safe:active:scale-95";

  return (
    <div className="space-y-3">
      <PLUCard member={member} variant={variant} signature={local} onSign={pc ? () => setSigning(true) : undefined} />

      {!signed && pc && (
        <motion.button type="button" onClick={() => setSigning(true)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
          className="w-full flex items-center gap-3 p-3 rounded-xl border-2 border-dashed border-plu-yellow bg-plu-yellow/10 text-left print:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-red">
          <PenLine className="w-5 h-5 text-plu-red shrink-0" aria-hidden="true" />
          <span className="text-sm"><b className="block text-text">Your card is not signed yet</b><span className="text-muted">Add your signature so the card is complete.</span></span>
        </motion.button>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 print:hidden" role="group" aria-label="Card actions">
        <button type="button" onClick={() => download("pdf")} disabled={!!busy} aria-busy={busy === "pdf"} className={btn + " bg-plu-ink text-plu-yellow dark:bg-plu-yellow dark:text-plu-ink"}>
          {busy === "pdf" ? <Download className="w-4 h-4 motion-safe:animate-bounce" aria-hidden="true" /> : <FileText className="w-4 h-4" aria-hidden="true" />} PDF
        </button>
        <button type="button" onClick={() => download("png")} disabled={!!busy} aria-busy={busy === "png"} className={btn + " bg-surface text-text border-2 border-border"}>
          {busy === "png" ? <Download className="w-4 h-4 motion-safe:animate-bounce" aria-hidden="true" /> : <ImageIcon className="w-4 h-4" aria-hidden="true" />} Image
        </button>
        <button type="button" onClick={() => window.print()} className={btn + " bg-surface text-text border-2 border-border"}>
          <Printer className="w-4 h-4" aria-hidden="true" /> Print
        </button>
        <button type="button" onClick={() => setSigning(true)} disabled={!pc} className={btn + " bg-plu-yellow text-plu-ink"}>
          <PenLine className="w-4 h-4" aria-hidden="true" /> {signed ? "Re-sign" : "Sign"}
        </button>
      </div>
      {signed && (
        <div className="flex justify-end print:hidden">
          <button type="button" onClick={removeSignature} className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-xs font-semibold text-muted hover:text-error focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-red rounded">
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Remove signature
          </button>
        </div>
      )}
      <p className="sr-only" aria-live="polite">{busy ? "Preparing your card download…" : ""}</p>

      <SignaturePad open={signing} name={member?.name} onClose={() => setSigning(false)} onSave={onSave} />
    </div>
  );
}

export default MyCard;
