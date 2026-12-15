import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Eraser, PenLine, Type, Undo2, X } from "lucide-react";
import { Button } from "./ui/Button";

type Point = { x: number; y: number; p: number };
type Stroke = Point[];

const INK = "#0B1F4B"; // blue-black, like a signing pen
const W = 600, H = 220; // drawing surface in CSS pixels (scaled for the screen)

/** Crop a canvas to its inked area (plus padding) and return a transparent PNG. */
function trimmed(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext("2d")!;
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3]! > 10) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const pad = Math.round(width * 0.02);
  minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad); maxY = Math.min(height - 1, maxY + pad);
  const out = document.createElement("canvas");
  out.width = maxX - minX + 1; out.height = maxY - minY + 1;
  out.getContext("2d")!.drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}

/**
 * SignaturePad: a modal where a member signs with finger, stylus or mouse,
 * or types their name (keyboard and screen-reader alternative).
 * Returns a cropped transparent PNG through onSave.
 */
export function SignaturePad({ open, name, onClose, onSave }: {
  open: boolean; name?: string | null; onClose: () => void; onSave: (dataUrl: string) => Promise<void> | void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const drawing = useRef(false);
  const [mode, setMode] = useState<"draw" | "type">("draw");
  const [typed, setTyped] = useState(name || "");
  const [count, setCount] = useState(0);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); strokes.current = []; setCount(0); setError(""); setAgree(false); setTyped(name || ""); setMode("draw"); requestAnimationFrame(redraw); }
    if (!open && d.open) d.close();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  function ctx() {
    const c = canvas.current!;
    const ratio = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    if (c.width !== W * ratio) { c.width = W * ratio; c.height = H * ratio; }
    const g = c.getContext("2d")!;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    return g;
  }

  function redraw() {
    if (!canvas.current) return;
    const g = ctx();
    g.clearRect(0, 0, W, H);
    g.strokeStyle = INK; g.fillStyle = INK; g.lineCap = "round"; g.lineJoin = "round";
    if (mode === "type") {
      const t = typed.trim();
      if (!t) return;
      let size = 76;
      g.font = `italic 600 ${size}px "Segoe Script", "Brush Script MT", "Lucida Handwriting", cursive`;
      while (g.measureText(t).width > W - 40 && size > 24) { size -= 4; g.font = g.font.replace(/\d+px/, size + "px"); }
      g.textAlign = "center"; g.textBaseline = "alphabetic";
      g.fillText(t, W / 2, H * 0.68);
      return;
    }
    for (const s of strokes.current) {
      if (s.length === 1) { g.beginPath(); g.arc(s[0]!.x, s[0]!.y, 1.6, 0, Math.PI * 2); g.fill(); continue; }
      for (let i = 1; i < s.length; i++) {
        const a = s[i - 1]!, b = s[i]!;
        g.lineWidth = 1.6 + 2.4 * ((a.p + b.p) / 2);
        g.beginPath(); g.moveTo(a.x, a.y);
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        g.quadraticCurveTo(a.x, a.y, mx, my); g.lineTo(b.x, b.y); g.stroke();
      }
    }
  }

  useEffect(() => { if (open) redraw(); }, [mode, typed, count, open]); // eslint-disable-line react-hooks/exhaustive-deps

  function point(e: React.PointerEvent): Point {
    const r = canvas.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H, p: e.pressure > 0 && e.pointerType !== "mouse" ? e.pressure : 0.5 };
  }
  const down = (e: React.PointerEvent) => { if (mode !== "draw") return; e.preventDefault(); canvas.current!.setPointerCapture(e.pointerId); drawing.current = true; strokes.current.push([point(e)]); setError(""); redraw(); };
  const move = (e: React.PointerEvent) => { if (!drawing.current) return; strokes.current[strokes.current.length - 1]!.push(point(e)); redraw(); };
  const up = () => { if (!drawing.current) return; drawing.current = false; setCount(strokes.current.length); };

  const undo = () => { strokes.current.pop(); setCount(strokes.current.length); };
  const clear = () => { strokes.current = []; setCount(0); if (mode === "type") setTyped(""); };

  async function save() {
    redraw();
    const url = trimmed(canvas.current!);
    if (!url) return setError(mode === "draw" ? "Please sign in the box first." : "Please type your name first.");
    if (!agree) return setError("Please confirm that this is your own signature.");
    setBusy(true);
    try { await onSave(url); onClose(); } finally { setBusy(false); }
  }

  const empty = mode === "draw" ? count === 0 : !typed.trim();

  return (
    <dialog ref={dialog} onClose={onClose} onCancel={onClose} aria-labelledby="sig-title" aria-describedby="sig-help"
      className="w-[min(640px,94vw)] p-0 rounded-2xl bg-surface text-text shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm">
      {open && (
        <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.22, ease: "easeOut" }}>
          <header className="flex items-center gap-3 px-5 py-4 bg-plu-ink text-white">
            <PenLine className="w-5 h-5 text-plu-yellow" aria-hidden="true" />
            <h2 id="sig-title" className="flex-1 font-black text-lg">Sign your PLU card</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="p-2 -mr-2 rounded-full hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow"><X className="w-5 h-5" /></button>
          </header>
          <div aria-hidden="true" className="flex h-1"><span className="flex-1 bg-plu-ink" /><span className="flex-1 bg-plu-yellow" /><span className="flex-1 bg-plu-red" /></div>

          <div className="p-5 space-y-4">
            <div role="tablist" aria-label="How to sign" className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-alt">
              {([["draw", "Draw", PenLine], ["type", "Type", Type]] as const).map(([m, label, Icon]) => (
                <button key={m} role="tab" type="button" aria-selected={mode === m} onClick={() => { setMode(m); setError(""); }}
                  className={"relative flex items-center justify-center gap-2 min-h-[44px] rounded-lg text-sm font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-red " + (mode === m ? "text-plu-ink" : "text-muted")}>
                  {mode === m && <motion.span layoutId="sig-tab" className="absolute inset-0 rounded-lg bg-plu-yellow" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
                  <Icon className="relative w-4 h-4" aria-hidden="true" /><span className="relative">{label}</span>
                </button>
              ))}
            </div>

            <p id="sig-help" className="text-sm text-muted">
              {mode === "draw" ? "Sign inside the box with your finger, a stylus or the mouse." : "Type your full name. It will appear in handwriting style."}
            </p>

            {mode === "type" && (
              <label className="block">
                <span className="sr-only">Your name</span>
                <input value={typed} onChange={e => { setTyped(e.target.value.slice(0, 40)); setError(""); }} autoComplete="name" placeholder="Your full name"
                  className="w-full h-11 px-3 rounded-xl bg-surface text-text border border-border focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow" />
              </label>
            )}

            <div className="relative rounded-xl bg-[#FBF8EF] border-2 border-dashed border-plu-yellow overflow-hidden">
              <canvas ref={canvas} aria-label={mode === "draw" ? "Signature drawing area" : "Signature preview"} role="img"
                onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}
                className={"block w-full aspect-[600/220] touch-none " + (mode === "draw" ? "cursor-crosshair" : "")} />
              <div aria-hidden="true" className="pointer-events-none absolute left-[6%] right-[6%] bottom-[24%] flex items-end gap-2 text-plu-ink/40">
                <span className="text-2xl font-light leading-none">×</span><span className="flex-1 border-b-2 border-plu-ink/25" />
              </div>
              {empty && mode === "draw" && (
                <p aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[28%] text-center text-sm font-semibold text-plu-ink/40 motion-safe:animate-pulse">Sign here</p>
              )}
            </div>

            <div className="flex gap-2">
              {mode === "draw" && <Button variant="secondary" size="sm" onClick={undo} disabled={count === 0}><Undo2 className="w-4 h-4" aria-hidden="true" /> Undo</Button>}
              <Button variant="secondary" size="sm" onClick={clear} disabled={empty}><Eraser className="w-4 h-4" aria-hidden="true" /> Clear</Button>
            </div>

            <label className="flex items-start gap-3 text-sm cursor-pointer">
              <input type="checkbox" checked={agree} onChange={e => { setAgree(e.target.checked); setError(""); }} className="mt-0.5 w-5 h-5 accent-[#FFD400] shrink-0" />
              <span>I confirm this is my own signature. I understand it will appear on my PLU membership card and <b>cannot be changed</b> after I save it.</span>
            </label>

            {error && <p role="alert" className="text-sm font-semibold text-error">{error}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button onClick={save} loading={busy}>Save signature</Button>
            </div>
          </div>
        </motion.div>
      )}
    </dialog>
  );
}

export default SignaturePad;
