import { useEffect } from "react";
import { create } from "zustand";
import { api } from "./api";
import { useAuth } from "./auth";

/**
 * The member's own signature for their PLU card.
 * Signing is COMPULSORY after login and PERMANENT: once saved it cannot be changed
 * or removed by the member (the server refuses; only an admin can reset it).
 * A copy is kept on this device so the card shows it at once, also offline; if the
 * server was unreachable when signing, the copy is sent again on the next app start.
 */
const key = (pc: string) => `plu_signature_${pc}`;

const useSigStore = create<{ byPc: Record<string, string | null> }>(() => ({ byPc: {} }));

function readLocal(pc: string): string | null {
  try { return localStorage.getItem(key(pc)); } catch { return null; }
}

/** The signature image (data URL) saved on this device for a PC number, if any. */
export function useLocalSignature(pc: string | null | undefined): string | null {
  return useSigStore(s => (!pc ? null : pc in s.byPc ? s.byPc[pc]! : readLocal(pc)));
}

const pcOf = (m: any): string | null => m?.pcNumber || m?.memberNumber || null;

/** True when the member has signed (on the server, or on this device awaiting upload). */
export function useIsSigned(member: any): boolean {
  const local = useLocalSignature(pcOf(member));
  return Boolean(member?.signaturePath || member?.signatureUrl || local);
}

function setMemberSignature(value: string) {
  const m = useAuth.getState().member;
  if (!m) return;
  const next = { ...m, signaturePath: value };
  localStorage.setItem("plu_member", JSON.stringify(next));
  useAuth.setState({ member: next });
}

async function upload(dataUrl: string): Promise<boolean> {
  try {
    await api.post("/members/me/signature", { image: dataUrl });
    setMemberSignature(dataUrl);
    return true;
  } catch (e: any) {
    // 409: already signed on the server (e.g. from another device). Treat as done.
    if (e?.response?.status === 409) { setMemberSignature(dataUrl); return true; }
    return false;
  }
}

/** Save a drawn signature once. Returns true when the server stored it. */
export async function saveSignature(pc: string, dataUrl: string): Promise<boolean> {
  if (readLocal(pc) || useAuth.getState().member?.signaturePath) return true; // set once only
  try { localStorage.setItem(key(pc), dataUrl); } catch { /* storage full: still shown this session */ }
  useSigStore.setState(s => ({ byPc: { ...s.byPc, [pc]: dataUrl } }));
  return upload(dataUrl);
}

/** On start: if a signature was made offline and never reached the server, send it now. */
export function useSignatureSync() {
  const member = useAuth((s: any) => s.member);
  const pc = pcOf(member);
  useEffect(() => {
    if (!pc || member?.signaturePath) return;
    const local = readLocal(pc);
    if (local) void upload(local);
  }, [pc, member?.signaturePath]);
}
