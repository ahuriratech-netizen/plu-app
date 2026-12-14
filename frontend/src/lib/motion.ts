import type { Variants } from "framer-motion";
import { useReducedMotion } from "./useReducedMotion";

/**
 * Shared PLU motion: sections rise in one after another (stagger), lists follow.
 * When the person asks their device for reduced motion, everything appears at once.
 * Usage: const { list, item } = useStagger();
 *   <motion.div variants={list} initial="hidden" animate="show"> <motion.div variants={item}/> …
 */
export function useStagger(step = 0.06) {
  const reduced = useReducedMotion();
  const list: Variants = { hidden: {}, show: { transition: { staggerChildren: reduced ? 0 : step } } };
  const item: Variants = reduced
    ? { hidden: { opacity: 1 }, show: { opacity: 1 } }
    : { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: "easeOut" } } };
  return { list, item, reduced };
}
