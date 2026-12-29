"use client";

import React, { useEffect, useRef, useState } from "react";
import { animate, useInView, useReducedMotion } from "framer-motion";

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  duration?: number;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  className = "",
  duration = 0.65,
}: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.5 });
  const shouldReduceMotion = useReducedMotion();
  const [display, setDisplay] = useState<number>(value);
  const previousRef = useRef<number>(0);

  useEffect(() => {
    if (!isInView) return;
    if (shouldReduceMotion) {
      previousRef.current = value;
      return;
    }

    const from = previousRef.current;
    previousRef.current = value;

    const controls = animate(from, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        setDisplay(latest);
      },
    });

    return () => controls.stop();
  }, [value, isInView, shouldReduceMotion, duration]);

  const rendered = shouldReduceMotion ? value : display;

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {rendered.toFixed(decimals)}
      {suffix}
    </span>
  );
}
