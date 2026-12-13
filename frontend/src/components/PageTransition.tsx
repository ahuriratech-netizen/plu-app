import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Routes, useLocation } from "react-router-dom";
import { useReducedMotion } from "../lib/useReducedMotion";

const MOTION = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
};
const STILL = { initial: { opacity: 1 }, animate: { opacity: 1 }, exit: { opacity: 1 } };

/** Fade + 8px slide between pages (180ms); no movement under reduced motion. */
export function PageTransition({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      variants={reduced ? STILL : MOTION}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={{ duration: reduced ? 0 : 0.18, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

/** Drop-in replacement for <Routes> that animates route changes. */
export function AnimatedRoutes({ children }: { children: ReactNode }) {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <PageTransition key={location.pathname}>
        <Routes location={location}>{children}</Routes>
      </PageTransition>
    </AnimatePresence>
  );
}
