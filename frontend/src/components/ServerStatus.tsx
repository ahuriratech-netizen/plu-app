import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { WifiOff, Loader2 } from "lucide-react";
import { useServer, wakeServer } from "../lib/server";
import { useReducedMotion } from "../lib/useReducedMotion";

/** One calm notice while the PLU server wakes up or the device is offline. Replaces error pop-ups. */
export function ServerStatus() {
  const status = useServer(s => s.status);
  const reduced = useReducedMotion();
  useEffect(() => { wakeServer(); }, []);
  const show = status === "waking" || status === "offline";
  return (
    <div role="status" aria-live="polite" className="fixed top-0 inset-x-0 z-[60] flex justify-center pointer-events-none print:hidden">
      <AnimatePresence>
        {show && (
          <motion.div key={status}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -24 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? { opacity: 0 } : { opacity: 0, y: -24 }}
            className={"pointer-events-auto mt-2 mx-3 flex items-center gap-2 px-4 py-2.5 rounded-full shadow-lg text-sm font-bold " +
              (status === "offline" ? "bg-plu-red text-white" : "bg-plu-ink text-plu-yellow")}>
            {status === "offline"
              ? <><WifiOff className="w-4 h-4" aria-hidden="true" /> You're offline. We'll reconnect automatically.
                  <button type="button" onClick={() => wakeServer()} className="ml-1 underline underline-offset-2">Retry</button></>
              : <><Loader2 className="w-4 h-4 motion-safe:animate-spin" aria-hidden="true" /> Connecting to PLU… this can take up to a minute</>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
