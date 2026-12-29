"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { evaluateClaim } from "@/lib/rule-engine";
import type { CategoryRule, UnsupportedClause } from "@/lib/policy-types";

interface HeroPipelineSceneProps {
  heroRef: React.RefObject<HTMLElement | null>;
}

const SAMPLE_RULES: CategoryRule[] = [
  {
    id: "hero-meals",
    category: "Meals",
    maxAmount: 75,
    receiptRequiredAbove: 25,
    notes: "Receipt required above USD 25.00; hard cap USD 75.00.",
  },
];

const SAMPLE_CLAUSES: UnsupportedClause[] = [
  {
    id: "hero-alcohol",
    title: "Alcohol & Client Entertainment",
    triggerKeywords: ["wine", "alcohol", "bar", "cocktail"],
    reason: "Alcohol requires Finance sign-off.",
  },
];

interface HeroScenario {
  id: "approved" | "rejected" | "review";
  pillLabel: string;
  receiptId: string;
  merchant: string;
  category: string;
  amount: number;
  hasReceipt: boolean;
  description: string;
  item1: { name: string; price: string };
  item2: { name: string; price: string };
  verdictShort: string;
  verdictSub: string;
  statusLine: string;
}

const HERO_SCENARIOS: HeroScenario[] = [
  {
    id: "approved",
    pillLabel: "Meals · $24.50",
    receiptId: "RECEIPT #4092",
    merchant: "Sweetgreen",
    category: "Meals",
    amount: 24.5,
    hasReceipt: false,
    description: "Team lunch harvest bowl",
    item1: { name: "Harvest Bowl", price: "18.50" },
    item2: { name: "Drink + Tax", price: "6.00" },
    verdictShort: "Approved",
    verdictSub: "Within $75.00 Meals cap",
    statusLine: "Sample Meals claim ($24.50) cleared all 4 policy gates",
  },
  {
    id: "rejected",
    pillLabel: "Over cap · $92.00",
    receiptId: "RECEIPT #4108",
    merchant: "Harbor Bistro",
    category: "Meals",
    amount: 92,
    hasReceipt: true,
    description: "Team dinner at Harbor Bistro",
    item1: { name: "Main Entree", price: "78.00" },
    item2: { name: "Tax + Tip", price: "14.00" },
    verdictShort: "Rejected",
    verdictSub: "Exceeds $75.00 Meals cap",
    statusLine: "Sample Meals claim ($92.00) blocked at Gate 03 (Category Cap)",
  },
  {
    id: "review",
    pillLabel: "Client wine · $64.00",
    receiptId: "RECEIPT #4115",
    merchant: "Bistro Noir",
    category: "Meals",
    amount: 64,
    hasReceipt: true,
    description: "Client dinner with wine",
    item1: { name: "Dinner Plate", price: "42.00" },
    item2: { name: "House Wine", price: "22.00" },
    verdictShort: "Finance review",
    verdictSub: 'Matched clause: "wine"',
    statusLine: "Sample Meals claim ($64.00) escalated at Gate 01 (Clauses)",
  },
];

// Primary SVG pipeline conduit from receipt intake -> 4 gates -> verdict chamber
const PIPELINE_PATH =
  "M 176 112 L 454 112 C 514 112 528 140 528 178 C 528 216 514 244 454 244 L 268 244 C 216 244 202 272 202 310 C 202 348 216 372 268 372 L 388 372";

// Precomputed keyframes along PIPELINE_PATH for the glowing signal orb
const ORB_KEYFRAMES_X = [176, 268, 360, 454, 526, 454, 360, 268, 204, 268, 388];
const ORB_KEYFRAMES_Y = [112, 112, 112, 112, 178, 244, 244, 244, 310, 372, 372];

type GateVisualState = "pass" | "fail" | "flag" | "skip";

export function HeroPipelineScene({ heroRef }: HeroPipelineSceneProps) {
  const shouldReduceMotion = useReducedMotion();
  const sceneRef = useRef<HTMLDivElement>(null);
  const [scenarioId, setScenarioId] = useState<HeroScenario["id"]>("approved");
  const [hasLoadedSweep, setHasLoadedSweep] = useState(false);
  const [isPointerInside, setIsPointerInside] = useState(false);
  const [activeStage, setActiveStage] = useState<number>(4);

  const scenario =
    HERO_SCENARIOS.find((s) => s.id === scenarioId) ?? HERO_SCENARIOS[0];

  // Real deterministic evaluation via PolicyProof's actual rule engine
  const evaluation = useMemo(
    () =>
      evaluateClaim({
        policyCurrency: "USD",
        rules: SAMPLE_RULES,
        unsupportedClauses: SAMPLE_CLAUSES,
        claim: {
          category: scenario.category,
          amount: scenario.amount,
          currency: "USD",
          hasReceipt: scenario.hasReceipt,
          merchant: scenario.merchant,
          description: scenario.description,
        },
      }),
    [scenario]
  );

  // Derive exact gate states from the real evaluation result
  const gates = useMemo(() => {
    const clauseMatched = evaluation.matchedClauseId !== null;
    const overCap = !clauseMatched && scenario.amount > 75;
    const missingReceipt =
      !clauseMatched && !overCap && scenario.amount > 25 && !scenario.hasReceipt;

    const list: Array<{
      id: string;
      step: string;
      label: string;
      sub: string;
      cx: number;
      cy: number;
      delay: number;
      state: GateVisualState;
    }> = [
      {
        id: "clauses",
        step: "01",
        label: "Clauses",
        sub: clauseMatched ? 'Matched "wine"' : "No flagged terms",
        cx: 268,
        cy: 112,
        delay: 0.45,
        state: clauseMatched ? "flag" : "pass",
      },
      {
        id: "currency",
        step: "02",
        label: "Currency",
        sub: "USD base match",
        cx: 454,
        cy: 112,
        delay: 0.78,
        state: clauseMatched ? "skip" : "pass",
      },
      {
        id: "cap",
        step: "03",
        label: "Category Cap",
        sub: overCap
          ? `$${scenario.amount.toFixed(2)} > $75.00`
          : `$${scenario.amount.toFixed(2)} ≤ $75.00`,
        cx: 454,
        cy: 244,
        delay: 1.1,
        state: clauseMatched ? "skip" : overCap ? "fail" : "pass",
      },
      {
        id: "receipt",
        step: "04",
        label: "Receipt Gate",
        sub: scenario.hasReceipt
          ? "Receipt attached"
          : scenario.amount <= 25
            ? "≤ $25 optional"
            : "Receipt missing",
        cx: 268,
        cy: 244,
        delay: 1.42,
        state:
          clauseMatched || overCap ? "skip" : missingReceipt ? "fail" : "pass",
      },
    ];
    return list;
  }, [evaluation, scenario]);

  const theme = useMemo(() => {
    if (evaluation.decision === "REJECTED") {
      return {
        accentHex: "#fb7185",
        accentSoft: "rgba(251, 113, 133, 0.55)",
        accentBorder: "rgba(251, 113, 133, 0.48)",
        accentFill: "rgba(244, 63, 94, 0.16)",
        rimHex: "rgba(253, 164, 175, 0.48)",
        labelHex: "#fda4af",
        verdictBgTop: "#2b1019",
        verdictBgBottom: "#140b15",
        orbGlow: "rgba(244, 63, 94, 0.18)",
        tagText: "VERDICT · GATE 03 BLOCK",
        totalHex: "#fb7185",
      };
    }
    if (evaluation.decision === "NEEDS_FINANCE_REVIEW") {
      return {
        accentHex: "#fbbf24",
        accentSoft: "rgba(251, 191, 36, 0.55)",
        accentBorder: "rgba(251, 191, 36, 0.48)",
        accentFill: "rgba(245, 158, 11, 0.16)",
        rimHex: "rgba(253, 230, 138, 0.48)",
        labelHex: "#fcd34d",
        verdictBgTop: "#291f0e",
        verdictBgBottom: "#131015",
        orbGlow: "rgba(245, 158, 11, 0.18)",
        tagText: "VERDICT · GATE 01 FLAG",
        totalHex: "#fbbf24",
      };
    }
    return {
      accentHex: "#34d399",
      accentSoft: "rgba(52, 211, 153, 0.55)",
      accentBorder: "rgba(52, 211, 153, 0.48)",
      accentFill: "rgba(16, 185, 129, 0.16)",
      rimHex: "rgba(110, 231, 183, 0.45)",
      labelHex: "#6ee7b7",
      verdictBgTop: "#0f2523",
      verdictBgBottom: "#0b1521",
      orbGlow: "rgba(16, 185, 129, 0.18)",
      tagText: "VERDICT · 4/4 PASSED",
      totalHex: "#34d399",
    };
  }, [evaluation.decision]);

  // Desktop cursor-following ambient light behind the graphic
  const cursorX = useMotionValue(320);
  const cursorY = useMotionValue(220);
  const smoothCursorX = useSpring(cursorX, { stiffness: 140, damping: 24 });
  const smoothCursorY = useSpring(cursorY, { stiffness: 140, damping: 24 });
  const cursorLightBg = useMotionTemplate`radial-gradient(440px circle at ${smoothCursorX}px ${smoothCursorY}px, rgba(99, 102, 241, 0.28), rgba(55, 48, 163, 0.1) 46%, transparent 74%)`;

  // Scroll-linked motion through the hero section
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    mass: 0.4,
  });

  // Volumetric ambient ring parallax behind the pipeline stage
  const backdropRingY = useTransform(smoothScroll, [0, 1], [-14, 34]);

  // Receipt glides down and slightly inward along the intake channel as the user scrolls
  const receiptScrollY = useTransform(smoothScroll, [0, 0.75], [0, 118]);
  const receiptScrollX = useTransform(smoothScroll, [0, 0.75], [0, 22]);
  const receiptScrollRotate = useTransform(smoothScroll, [0, 0.75], [-2, 2.5]);

  // Glowing scroll-driven signal travels along the exact pipeline coordinates
  const scrollOrbX = useTransform(
    smoothScroll,
    [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
    ORB_KEYFRAMES_X
  );
  const scrollOrbY = useTransform(
    smoothScroll,
    [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
    ORB_KEYFRAMES_Y
  );
  const scrollBeamLength = useTransform(smoothScroll, [0, 0.85], [0.16, 1]);
  const verdictScrollScale = useTransform(smoothScroll, [0.45, 0.82], [1, 1.03]);

  useEffect(() => {
    if (shouldReduceMotion) return;
    const timer = window.setTimeout(() => setHasLoadedSweep(true), 1750);
    return () => window.clearTimeout(timer);
  }, [shouldReduceMotion, scenarioId]);

  useEffect(() => {
    if (shouldReduceMotion) return;
    return smoothScroll.on("change", (v) => {
      if (v < 0.04) {
        setActiveStage(4);
      } else if (v < 0.22) {
        setActiveStage(1);
      } else if (v < 0.42) {
        setActiveStage(2);
      } else if (v < 0.62) {
        setActiveStage(3);
      } else {
        setActiveStage(4);
      }
    });
  }, [smoothScroll, shouldReduceMotion]);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (shouldReduceMotion || e.pointerType !== "mouse") return;
    const rect = sceneRef.current?.getBoundingClientRect();
    if (!rect) return;
    cursorX.set(e.clientX - rect.left);
    cursorY.set(e.clientY - rect.top);
  }

  function handleSelectScenario(nextId: HeroScenario["id"]) {
    if (nextId === scenarioId) return;
    setHasLoadedSweep(false);
    setScenarioId(nextId);
  }

  const stageLabel =
    activeStage === 1
      ? "01 · Scanning clauses"
      : activeStage === 2
        ? "02 · Checking currency & cap"
        : activeStage === 3
          ? "03 · Verifying receipt gate"
          : "04 · Verdict locked";

  const StatusIcon =
    evaluation.decision === "REJECTED"
      ? XCircle
      : evaluation.decision === "NEEDS_FINANCE_REVIEW"
        ? AlertTriangle
        : CheckCircle2;

  const statusIconClass =
    evaluation.decision === "REJECTED"
      ? "text-rose-400"
      : evaluation.decision === "NEEDS_FINANCE_REVIEW"
        ? "text-amber-400"
        : "text-emerald-400";

  return (
    <div
      ref={sceneRef}
      onPointerMove={handlePointerMove}
      onPointerEnter={(e) => {
        if (!shouldReduceMotion && e.pointerType === "mouse") {
          setIsPointerInside(true);
        }
      }}
      onPointerLeave={() => setIsPointerInside(false)}
      className="relative"
    >
      {/* Desktop cursor-following light behind the graphic (never covers text or blocks clicks) */}
      {!shouldReduceMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-6 z-0 hidden rounded-[32px] transition-opacity duration-300 lg:block"
          style={{
            background: cursorLightBg,
            opacity: isPointerInside ? 1 : 0.45,
          }}
        />
      )}

      {/* Main layered architectural stage */}
      <div className="pp-pipeline-stage relative z-10 overflow-hidden rounded-2xl border border-white/[0.11] bg-[#0b101d]/90 p-4 shadow-[0_28px_70px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.09)] backdrop-blur-xl sm:p-6">
        {/* Ambient back-depth grid, halftone texture & volumetric scroll aura inside the stage */}
        <div
          aria-hidden="true"
          className="pp-grid-dark pointer-events-none absolute inset-0 opacity-40"
        />
        <div
          aria-hidden="true"
          className="pp-halftone-dark pointer-events-none absolute inset-0 opacity-35"
        />
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full"
          style={{
            y: shouldReduceMotion ? 0 : backdropRingY,
            background:
              "radial-gradient(circle, rgba(99,102,241,0.28) 0%, rgba(55,48,163,0.1) 46%, transparent 72%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 left-1/3 h-52 w-72 rounded-full transition-colors duration-500"
          style={{
            background: `radial-gradient(circle, ${theme.orbGlow} 0%, transparent 72%)`,
          }}
        />

        {/* Scene top bar with explicit "Illustrative demo" label */}
        <div className="relative z-10 mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md border border-indigo-400/30 bg-indigo-500/15 text-indigo-300">
              <ShieldCheck className="h-3.5 w-3.5" />
            </span>
            <span className="font-mono text-[11.5px] font-semibold tracking-tight text-slate-200">
              Policy-check pipeline
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-indigo-400/25 bg-[#141c31] px-2.5 py-0.5 font-mono text-[10.5px] text-indigo-200 sm:inline-flex">
              {shouldReduceMotion ? "Static view" : stageLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
              Illustrative demo
            </span>
          </div>
        </div>

        {/* Interactive scenario switcher (runs real evaluateClaim engine) */}
        <div
          className="relative z-10 mb-3 flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Sample expense scenarios"
        >
          {HERO_SCENARIOS.map((item) => {
            const active = item.id === scenarioId;
            const dotClass =
              item.id === "approved"
                ? "bg-emerald-400"
                : item.id === "rejected"
                  ? "bg-rose-400"
                  : "bg-amber-400";
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectScenario(item.id)}
                className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? "text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="hero-scenario-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full border border-white/18 bg-white/[0.1]"
                  />
                )}
                <span className={`relative z-10 h-1.5 w-1.5 rounded-full ${dotClass}`} />
                <span className="relative z-10">{item.pillLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Original layered SVG pipeline scene */}
        <div className="relative z-10 w-full">
          <svg
            viewBox="0 0 640 440"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            role="img"
            aria-label={`Illustrative demo showing ${scenario.merchant} ($${scenario.amount.toFixed(2)}) passing through PolicyProof's four-gate policy-check pipeline and resolving to ${scenario.verdictShort}`}
            className="h-auto w-full select-none"
          >
            <defs>
              <linearGradient
                id={`pp-pipe-grad-${scenarioId}`}
                x1="176"
                y1="112"
                x2="388"
                y2="372"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#818cf8" />
                <stop offset="55%" stopColor="#6366f1" />
                <stop offset="100%" stopColor={theme.accentHex} />
              </linearGradient>

              <linearGradient
                id="pp-receipt-bg"
                x1="34"
                y1="56"
                x2="168"
                y2="252"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#172038" />
                <stop offset="100%" stopColor="#0f1629" />
              </linearGradient>

              <linearGradient
                id={`pp-verdict-bg-${scenarioId}`}
                x1="388"
                y1="316"
                x2="606"
                y2="418"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor={theme.verdictBgTop} />
                <stop offset="100%" stopColor={theme.verdictBgBottom} />
              </linearGradient>

              <linearGradient
                id="pp-scanner-beam"
                x1="0"
                y1="0"
                x2="1"
                y2="0"
              >
                <stop offset="0%" stopColor="#6366f1" stopOpacity="0" />
                <stop offset="50%" stopColor="#a5b4fc" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
              </linearGradient>

              <filter
                id="pp-glow-strong"
                x="-40%"
                y="-40%"
                width="180%"
                height="180%"
              >
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <filter
                id="pp-glow-soft"
                x="-30%"
                y="-30%"
                width="160%"
                height="160%"
              >
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Back depth architectural panels */}
            <rect
              x="18"
              y="26"
              width="174"
              height="388"
              rx="18"
              fill="#0f1629"
              fillOpacity="0.55"
              stroke="rgba(255,255,255,0.08)"
            />
            <text
              x="34"
              y="49"
              fill="#94a3b8"
              fontSize="10"
              fontFamily="var(--font-mono), monospace"
              letterSpacing="1.2"
            >
              RECEIPT INTAKE
            </text>

            {/* Vertical guide rail behind receipt showing scroll travel path */}
            <line
              x1="105"
              y1="66"
              x2="105"
              y2="394"
              stroke="rgba(129,140,248,0.16)"
              strokeWidth="2"
              strokeDasharray="4 6"
            />

            {/* Right pipeline deck panel */}
            <rect
              x="212"
              y="26"
              width="410"
              height="274"
              rx="18"
              fill="#0f1629"
              fillOpacity="0.48"
              stroke="rgba(255,255,255,0.08)"
            />
            <text
              x="230"
              y="49"
              fill="#94a3b8"
              fontSize="10"
              fontFamily="var(--font-mono), monospace"
              letterSpacing="1.2"
            >
              DETERMINISTIC CHECK GATES
            </text>

            {/* Base recessed pipeline conduit */}
            <path
              d={PIPELINE_PATH}
              stroke="#141c31"
              strokeWidth="12"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={PIPELINE_PATH}
              stroke="rgba(255,255,255,0.11)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Animated glowing signal trail on load / scenario switch */}
            {shouldReduceMotion ? (
              <path
                d={PIPELINE_PATH}
                stroke={`url(#pp-pipe-grad-${scenarioId})`}
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <>
                {/* Load/scenario-driven glowing sweep */}
                <motion.path
                  key={`sweep-${scenarioId}`}
                  d={PIPELINE_PATH}
                  stroke={`url(#pp-pipe-grad-${scenarioId})`}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#pp-glow-soft)"
                  initial={{ pathLength: 0, opacity: 0.4 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{
                    duration: 1.55,
                    delay: 0.2,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                />
                {/* Continuous luminous energy stream (visible on load without hovering) */}
                <path
                  d={PIPELINE_PATH}
                  stroke={theme.labelHex}
                  strokeOpacity="0.72"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="10 22"
                  className="pp-conduit-flow"
                  filter="url(#pp-glow-soft)"
                />
                {/* Scroll-driven bright energy overlay along the conduit */}
                <motion.path
                  d={PIPELINE_PATH}
                  stroke="#a5b4fc"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#pp-glow-strong)"
                  style={{ pathLength: scrollBeamLength }}
                />
              </>
            )}

            {/* Intake port socket */}
            <circle
              cx="176"
              cy="112"
              r="7"
              fill="#0b101d"
              stroke="#818cf8"
              strokeWidth="2.5"
            />

            {/* 4 Check Gate Nodes */}
            {gates.map((gate) => {
              const isHighlightedByScroll = activeStage >= Number(gate.step);
              const dotColor =
                gate.state === "pass"
                  ? "#34d399"
                  : gate.state === "fail"
                    ? "#fb7185"
                    : gate.state === "flag"
                      ? "#fbbf24"
                      : "#475569";
              const plateStroke =
                gate.state === "fail"
                  ? "rgba(251, 113, 133, 0.55)"
                  : gate.state === "flag"
                    ? "rgba(251, 191, 36, 0.55)"
                    : isHighlightedByScroll && gate.state === "pass"
                      ? "rgba(129, 140, 248, 0.42)"
                      : "rgba(255, 255, 255, 0.09)";

              return (
                <g
                  key={`${scenarioId}-${gate.id}`}
                  opacity={gate.state === "skip" ? 0.52 : 1}
                >
                  {/* Gate card plate */}
                  <rect
                    x={gate.cx - 66}
                    y={gate.cy - 36}
                    width="132"
                    height="72"
                    rx="14"
                    fill="#0b101d"
                    stroke={plateStroke}
                    strokeWidth="1.25"
                  />

                  {/* Subtle top highlight on gate plate */}
                  <line
                    x1={gate.cx - 52}
                    y1={gate.cy - 35}
                    x2={gate.cx + 52}
                    y2={gate.cy - 35}
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="1"
                  />

                  {/* Step tag */}
                  <text
                    x={gate.cx - 52}
                    y={gate.cy - 15}
                    fill={
                      gate.state === "fail"
                        ? "#fda4af"
                        : gate.state === "flag"
                          ? "#fcd34d"
                          : "#818cf8"
                    }
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="var(--font-mono), monospace"
                  >
                    GATE {gate.step}
                  </text>

                  {/* Status indicator dot */}
                  {shouldReduceMotion ? (
                    <circle
                      cx={gate.cx + 48}
                      cy={gate.cy - 19}
                      r="4.5"
                      fill={dotColor}
                    />
                  ) : (
                    <motion.circle
                      cx={gate.cx + 48}
                      cy={gate.cy - 19}
                      r="4.5"
                      fill={dotColor}
                      filter={gate.state === "skip" ? undefined : "url(#pp-glow-soft)"}
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{
                        delay: gate.delay,
                        duration: 0.26,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    />
                  )}

                  {/* Gate label */}
                  <text
                    x={gate.cx - 52}
                    y={gate.cy + 5}
                    fill="#ffffff"
                    fontSize="13.5"
                    fontWeight="600"
                    fontFamily="var(--font-sans), sans-serif"
                  >
                    {gate.label}
                  </text>

                  {/* Gate subtext */}
                  <text
                    x={gate.cx - 52}
                    y={gate.cy + 23}
                    fill={
                      gate.state === "fail"
                        ? "#fda4af"
                        : gate.state === "flag"
                          ? "#fcd34d"
                          : "#94a3b8"
                    }
                    fontSize="10.2"
                    fontFamily="var(--font-mono), monospace"
                  >
                    {gate.sub}
                  </text>
                </g>
              );
            })}

            {/* Layered SVG Expense Receipt (enters on load/switch + glides on scroll) */}
            <motion.g
              key={`receipt-${scenarioId}`}
              initial={
                shouldReduceMotion
                  ? false
                  : { y: -32, opacity: 0, rotate: -4 }
              }
              animate={
                shouldReduceMotion ? undefined : { y: 0, opacity: 1, rotate: -2 }
              }
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              style={
                shouldReduceMotion
                  ? undefined
                  : {
                      x: receiptScrollX,
                      y: receiptScrollY,
                      rotate: receiptScrollRotate,
                      originX: "104px",
                      originY: "152px",
                    }
              }
            >
              {/* Soft drop shadow layer */}
              <rect
                x="40"
                y="74"
                width="134"
                height="182"
                rx="14"
                fill="#000000"
                fillOpacity="0.45"
              />

              {/* Serrated receipt paper body */}
              <path
                d="M 38 72 L 47 65 L 56 72 L 65 65 L 74 72 L 83 65 L 92 72 L 101 65 L 110 72 L 119 65 L 128 72 L 137 65 L 146 72 L 155 65 L 164 72 L 170 67 L 170 242 L 161 249 L 152 242 L 143 249 L 134 242 L 125 249 L 116 242 L 107 249 L 98 242 L 89 249 L 80 242 L 71 249 L 62 242 L 53 249 L 44 242 L 38 247 Z"
                fill="url(#pp-receipt-bg)"
                stroke="rgba(165, 180, 252, 0.38)"
                strokeWidth="1.25"
              />

              {/* Receipt header */}
              <text
                x="50"
                y="93"
                fill="#a5b4fc"
                fontSize="9.5"
                fontWeight="600"
                fontFamily="var(--font-mono), monospace"
                letterSpacing="1"
              >
                {scenario.receiptId}
              </text>
              <text
                x="50"
                y="112"
                fill="#ffffff"
                fontSize="13.5"
                fontWeight="700"
                fontFamily="var(--font-sans), sans-serif"
              >
                {scenario.merchant}
              </text>
              <text
                x="50"
                y="127"
                fill="#94a3b8"
                fontSize="10"
                fontFamily="var(--font-mono), monospace"
              >
                {scenario.category} · USD
              </text>

              {/* Dashed divider */}
              <line
                x1="50"
                y1="139"
                x2="158"
                y2="139"
                stroke="rgba(255,255,255,0.14)"
                strokeDasharray="3 3"
              />

              {/* Line items */}
              <text
                x="50"
                y="157"
                fill="#cbd5e1"
                fontSize="10"
                fontFamily="var(--font-mono), monospace"
              >
                {scenario.item1.name}
              </text>
              <text
                x="158"
                y="157"
                textAnchor="end"
                fill="#cbd5e1"
                fontSize="10"
                fontFamily="var(--font-mono), monospace"
              >
                {scenario.item1.price}
              </text>
              <text
                x="50"
                y="173"
                fill="#cbd5e1"
                fontSize="10"
                fontFamily="var(--font-mono), monospace"
              >
                {scenario.item2.name}
              </text>
              <text
                x="158"
                y="173"
                textAnchor="end"
                fill="#cbd5e1"
                fontSize="10"
                fontFamily="var(--font-mono), monospace"
              >
                {scenario.item2.price}
              </text>

              <line
                x1="50"
                y1="185"
                x2="158"
                y2="185"
                stroke="rgba(255,255,255,0.14)"
                strokeDasharray="3 3"
              />

              {/* Total row */}
              <text
                x="50"
                y="204"
                fill="#94a3b8"
                fontSize="10"
                fontWeight="600"
                fontFamily="var(--font-mono), monospace"
              >
                TOTAL
              </text>
              <text
                x="158"
                y="205"
                textAnchor="end"
                fill={theme.totalHex}
                fontSize="13.5"
                fontWeight="700"
                fontFamily="var(--font-mono), monospace"
              >
                ${scenario.amount.toFixed(2)}
              </text>

              {/* Barcode detail */}
              <g opacity="0.55">
                {[50, 56, 60, 67, 72, 78, 86, 92, 96, 104, 111, 117, 125, 130, 138, 145, 152].map(
                  (bx, i) => (
                    <rect
                      key={bx}
                      x={bx}
                      y="218"
                      width={i % 3 === 0 ? 3 : 1.5}
                      height="13"
                      rx="0.5"
                      fill="#94a3b8"
                    />
                  )
                )}
              </g>

              {/* Animated optical scan line sweeping over the receipt */}
              {!shouldReduceMotion && (
                <motion.rect
                  x="40"
                  width="128"
                  height="3"
                  rx="1.5"
                  fill="url(#pp-scanner-beam)"
                  initial={{ y: 78, opacity: 0 }}
                  animate={{ y: [78, 224, 78], opacity: [0.15, 0.95, 0.15] }}
                  transition={{
                    duration: 3.4,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />
              )}
            </motion.g>

            {/* Glowing signal pulse traveling through the checks on load & looping subtly */}
            {!shouldReduceMotion && (
              <motion.g
                key={`pulse-orb-${scenarioId}`}
                initial={{
                  x: ORB_KEYFRAMES_X[0],
                  y: ORB_KEYFRAMES_Y[0],
                  opacity: 0,
                }}
                animate={{
                  x: ORB_KEYFRAMES_X,
                  y: ORB_KEYFRAMES_Y,
                  opacity: [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
                }}
                transition={{
                  duration: 2.0,
                  delay: 0.25,
                  repeat: Infinity,
                  repeatDelay: 2.3,
                  ease: "easeInOut",
                }}
              >
                <circle
                  cx="0"
                  cy="0"
                  r="11"
                  fill={theme.accentHex}
                  fillOpacity="0.38"
                  filter="url(#pp-glow-strong)"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="5"
                  fill="#ffffff"
                  filter="url(#pp-glow-soft)"
                />
              </motion.g>
            )}

            {/* Scroll-linked signal carriage orb (moves directly with scroll through the hero) */}
            {!shouldReduceMotion && (
              <motion.g
                style={{
                  x: scrollOrbX,
                  y: scrollOrbY,
                }}
              >
                <circle
                  cx="0"
                  cy="0"
                  r="13"
                  fill={theme.accentHex}
                  fillOpacity="0.24"
                  filter="url(#pp-glow-strong)"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="5.5"
                  fill="#ffffff"
                  stroke={theme.accentHex}
                  strokeWidth="2"
                />
              </motion.g>
            )}

            {/* Verdict Chamber (reveals after signal completes on load or scenario switch) */}
            <motion.g
              key={`verdict-${scenarioId}`}
              initial={
                shouldReduceMotion
                  ? false
                  : { opacity: 0, y: 10, scale: 0.96 }
              }
              animate={
                shouldReduceMotion ? undefined : { opacity: 1, y: 0, scale: 1 }
              }
              transition={{
                delay: 1.5,
                duration: 0.42,
                ease: [0.22, 1, 0.36, 1],
              }}
              style={
                shouldReduceMotion
                  ? undefined
                  : {
                      scale: verdictScrollScale,
                      originX: "498px",
                      originY: "370px",
                    }
              }
            >
              <rect
                x="388"
                y="324"
                width="234"
                height="90"
                rx="16"
                fill={`url(#pp-verdict-bg-${scenarioId})`}
                stroke={theme.accentBorder}
                strokeWidth="1.5"
              />
              {/* Top semantic rim highlight */}
              <line
                x1="408"
                y1="325"
                x2="602"
                y2="325"
                stroke={theme.rimHex}
                strokeWidth="1.2"
              />

              {/* Centered radiating verification pulse ring */}
              {!shouldReduceMotion && (
                <motion.circle
                  cx="422"
                  cy="369"
                  fill="none"
                  stroke={theme.accentSoft}
                  strokeWidth="1.5"
                  initial={{ r: 17, opacity: 0.6 }}
                  animate={{ r: [17, 25, 29], opacity: [0.6, 0.18, 0] }}
                  transition={{
                    duration: 2.6,
                    delay: 1.75,
                    repeat: Infinity,
                    ease: "easeOut",
                  }}
                />
              )}

              {/* Semantic verdict seal */}
              <circle
                cx="422"
                cy="369"
                r="17"
                fill={theme.accentFill}
                stroke={theme.accentBorder}
                strokeWidth="1.5"
              />
              {evaluation.decision === "APPROVED" ? (
                <path
                  d="M 415 369 L 420 374 L 430 363"
                  stroke="#34d399"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : evaluation.decision === "REJECTED" ? (
                <path
                  d="M 416 363 L 428 375 M 428 363 L 416 375"
                  stroke="#fb7185"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              ) : (
                <>
                  <line
                    x1="422"
                    y1="361"
                    x2="422"
                    y2="371"
                    stroke="#fbbf24"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <circle cx="422" cy="376" r="1.6" fill="#fbbf24" />
                </>
              )}

              <text
                x="450"
                y="354"
                fill={theme.labelHex}
                fontSize="9.5"
                fontWeight="600"
                fontFamily="var(--font-mono), monospace"
                letterSpacing="0.8"
              >
                {theme.tagText}
              </text>
              <text
                x="450"
                y="376"
                fill="#ffffff"
                fontSize="17.5"
                fontWeight="700"
                fontFamily="var(--font-display), sans-serif"
              >
                {scenario.verdictShort}
              </text>
              <text
                x="450"
                y="395"
                fill="#cbd5e1"
                fontSize="10.5"
                fontFamily="var(--font-mono), monospace"
              >
                {scenario.verdictSub}
              </text>
            </motion.g>
          </svg>
        </div>

        {/* Bottom status strip reinforcing determinism & scroll cue */}
        <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3 text-[11.5px]">
          <div className="flex items-center gap-2 text-slate-300">
            <StatusIcon className={`h-3.5 w-3.5 ${statusIconClass}`} />
            <span>
              {shouldReduceMotion || hasLoadedSweep
                ? scenario.statusLine
                : `Routing ${scenario.merchant} ($${scenario.amount.toFixed(2)}) through policy gates…`}
            </span>
          </div>
          <span className="font-mono text-[10.5px] text-indigo-300/90">
            {shouldReduceMotion
              ? "Reduced motion active"
              : "Scroll to trace signal"}
          </span>
        </div>
      </div>
    </div>
  );
}
