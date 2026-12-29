"use client";

import React from "react";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";

/**
 * Hairline scroll-progress indicator pinned to the top edge of the viewport.
 * Hardware-accelerated via scaleX transform and hidden under reduced motion.
 */
export function ScrollProgressBar() {
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 160,
    damping: 28,
    restDelta: 0.001,
  });

  if (shouldReduceMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="pointer-events-none fixed left-0 right-0 top-0 z-50 h-[2px] origin-left bg-gradient-to-r from-indigo-500 via-indigo-400 to-emerald-400 shadow-[0_0_10px_rgba(99,102,241,0.55)]"
    />
  );
}
