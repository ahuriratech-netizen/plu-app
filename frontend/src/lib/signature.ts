import { create } from "zustand";
import { api } from "./api";
import { useAuth } from "./auth";

/**
 * The member's own signature for their PLU card.
 * Kept on this device (so the card shows it at once and offline) and sent to the
 * server (POST /api/members/me/signature) so it follows the member to other devices.
 */
const key = (pc: string) => `plu_signature_${pc}`;

type SigState = { byPc: Record<string, string | null>; };
const useSigStore = create<SigState>(() => ({ byPc: {} }));

function readLocal(pc: string): string | null {
  try { return localStorage.getItem(key(pc)); } catch { return null; }
}

/** The signature image (data URL) saved on this device for a PC number, if any. */
export function useLocalSignature(pc: string | null | undefined): string | null {
  return useSigStore(s => {
    if (!pc) return null;
    return pc in s.byPc ? s.byPc[pc]! : readLocal(pc);
  });
}

function setMemberSignaturePath(path: string | null) {
  const m = useAuth.getState().member;
  if (!m) return;
  const next = { ...m, signaturePath: path };
  localStorage.setItem("plu_member", JSON.stringify(next));
  useAuth.setState({ member: next });
}

/** Save a drawn signature. Returns true when the server also stored it. */
export async function saveSignature(pc: string, dataUrl: string): Promise<boolean> {
  try { localStorage.setItem(key(pc), dataUrl); } catch { /* storage full: still shown this session */ }
  useSigStore.setState(s => ({ byPc: { ...s.byPc, [pc]: dataUrl } }));
  try {
    const r = await api.post("/members/me/signature", { image: dataUrl });
    if (r.data?.signaturePath) setMemberSignaturePath(r.data.signaturePath);
    return true;
  } catch { return false; }
}

/** Remove the signature from this device and the server. */
export async function clearSignature(pc: string): Promise<void> {
  try { localStorage.removeItem(key(pc)); } catch { /* ignore */ }
  useSigStore.setState(s => ({ byPc: { ...s.byPc, [pc]: null } }));
  setMemberSignaturePath(null);
  try { await api.delete("/members/me/signature"); } catch { /* removed locally; server retries next time */ }
}
