import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Lock, LogOut, PenLine, ShieldCheck } from "lucide-react";
import { PLUCard } from "./PLUCard";
import { SignaturePad } from "./SignaturePad";
import { saveSignature, useSignatureSync } from "../lib/signature";
import { useAuth } from "../lib/auth";
import { useStagger } from "../lib/motion";

/**
 * Shown instead of any signed-in page until the member has signed their card.
 * Signing is compulsory and done once: the signature is permanent afterwards.
 */
export function SignRequired({ member }: { member: any }) {
  const navigate = useNavigate();
  const logout = useAuth((s: any) => s.logout);
  const [open, setOpen] = useState(true);
  const { list, item } = useStagger(0.08);
  const pc: string | null = member?.pcNumber || member?.memberNumber || null;

  async function onSave(dataUrl: string) {
    if (!pc) return;
    const synced = await saveSignature(pc, dataUrl);
    if (synced) toast.success("Thank you. Your card is now signed.");
    else toast("Signature saved on this device. It will be sent to PLU as soon as the server is reachable.");
  }

  return (
    <div className="min-h-screen bg-surface-alt text-text">
      <header className="bg-plu-ink text-white">
        <div className="max-w-md mx-auto px-5 py-5 flex items-center gap-3">
          <img src="/plu-lion-logo.png" alt="" className="w-11 h-11 rounded-full ring-2 ring-plu-yellow" />
          <div className="flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-plu-yellow">Step required</p>
            <h1 className="text-xl font-black">Sign your membership card</h1>
          </div>
        </div>
        <div aria-hidden="true" className="flex h-1"><span className="flex-1 bg-plu-ink" /><span className="flex-1 bg-plu-yellow" /><span className="flex-1 bg-plu-red" /></div>
      </header>

      <motion.div variants={list} initial="hidden" animate="show" className="max-w-md mx-auto px-5 py-6 space-y-5 pb-32">
        <motion.p variants={item} className="text-sm text-muted">
          Every PLU membership card carries the holder's signature. Please sign once to continue using PLU Mobi.
        </motion.p>
        <motion.ul variants={item} className="space-y-2 text-sm">
          <li className="flex gap-3"><PenLine className="w-5 h-5 text-plu-red shrink-0" aria-hidden="true" />Sign with your finger, a stylus or the mouse, or type your name.</li>
          <li className="flex gap-3"><Lock className="w-5 h-5 text-plu-red shrink-0" aria-hidden="true" /><span><b>Your signature is permanent.</b> Once saved it cannot be changed. If there is a real mistake, PLU staff can reset it.</span></li>
          <li className="flex gap-3"><ShieldCheck className="w-5 h-5 text-plu-red shrink-0" aria-hidden="true" />It appears only on your card. The public verification page shows your name and status, not your private details.</li>
        </motion.ul>
        <motion.div variants={item}><PLUCard member={member} variant="standard" onSign={() => setOpen(true)} /></motion.div>
        <motion.div variants={item} className="grid gap-2">
          <button type="button" onClick={() => setOpen(true)}
            className="inline-flex items-center justify-center gap-2 min-h-[52px] rounded-xl bg-plu-yellow text-plu-ink font-black shadow-[0_4px_14px_rgba(255,212,0,0.4)] motion-safe:transition-transform motion-safe:active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-plu-red">
            <PenLine className="w-5 h-5" aria-hidden="true" /> Sign now
          </button>
          <button type="button" onClick={() => { logout(); navigate("/", { replace: true }); }}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl text-sm font-semibold text-muted hover:text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-red">
            <LogOut className="w-4 h-4" aria-hidden="true" /> Sign out
          </button>
        </motion.div>
      </motion.div>
      <SignaturePad open={open} name={member?.name} onClose={() => setOpen(false)} onSave={onSave} />
    </div>
  );
}

/** Mount once: uploads a signature that was saved offline. */
export function SignatureSync() {
  useSignatureSync();
  return null;
}

export default SignRequired;
