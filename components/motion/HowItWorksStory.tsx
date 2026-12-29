"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileCode2,
  FlaskConical,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";

const STORY_STEPS = [
  {
    index: 0,
    number: "01",
    tag: "Draft a policy",
    title: "Finance defines structured rules & clauses",
    description:
      "Draft category spending caps, receipt thresholds, and manual-review clauses—or send them directly from Claude via MCP—in a structured format instead of static PDFs.",
    icon: SlidersHorizontal,
    metric: "Structured caps, receipt gates & review keywords",
  },
  {
    index: 1,
    number: "02",
    tag: "Run boundary tests",
    title: "Verify every cent boundary before going live",
    description:
      "Run deterministic boundary tests across exact limits, missing receipts, foreign currencies, and restricted keywords. The publish guard blocks any policy with failing tests.",
    icon: FlaskConical,
    metric: "Publish guard blocks failing rules",
  },
  {
    index: 2,
    number: "03",
    tag: "Publish & check a claim",
    title: "Employees check expenses in seconds",
    description:
      "Once published, employees pick their company policy—no login required—and get an instant Approved, Rejected, or Needs finance review verdict with the exact matched rule.",
    icon: ClipboardCheck,
    metric: "Published policies only · 100% deterministic",
  },
] as const;

export function HowItWorksStory() {
  const shouldReduceMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeStep, setActiveStep] = useState<number>(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 65%", "end 70%"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    mass: 0.4,
  });

  // Moving signal indicator along the vertical track + quieter ambient backdrop drift
  const signalTop = useTransform(smoothProgress, [0, 1], ["6%", "88%"]);
  const ambientDriftY = useTransform(smoothProgress, [0, 1], [-24, 42]);

  useEffect(() => {
    if (shouldReduceMotion) return;
    return scrollYProgress.on("change", (latest) => {
      if (latest < 0.34) {
        setActiveStep(0);
      } else if (latest < 0.68) {
        setActiveStep(1);
      } else {
        setActiveStep(2);
      }
    });
  }, [scrollYProgress, shouldReduceMotion]);

  return (
    <section
      id="how-it-works"
      className="relative overflow-x-clip border-t border-white/[0.08] bg-[#07090f] py-20 text-white sm:py-28"
    >
      {/* Quieter continuation of the hero's scroll-responsive ambient light */}
      <motion.div
        aria-hidden="true"
        style={shouldReduceMotion ? undefined : { y: ambientDriftY }}
        className="pointer-events-none absolute right-[8%] top-20 h-[340px] w-[420px] rounded-full opacity-55"
      >
        <div
          className="h-full w-full rounded-full"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(79,70,229,0.2) 0%, rgba(16,185,129,0.06) 50%, transparent 72%)",
          }}
        />
      </motion.div>
      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
        {/* Section header */}
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="font-mono text-[11.5px] font-semibold uppercase tracking-[0.12em] text-indigo-400">
              How it works
            </p>
            <h2 className="mt-2 font-display text-[28px] font-bold tracking-[-0.025em] text-white sm:text-[34px]">
              Three steps from expense to clear answer
            </h2>
            <p className="mt-2.5 text-[15px] leading-relaxed text-slate-300">
              No guesswork and no hunting through static PDFs. Every check runs
              against the latest Finance-published rules.
            </p>
          </div>
          <Link
            href="/check"
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-indigo-300 transition hover:text-white"
          >
            Open employee checker
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Connected scroll story: left steps + moving signal rail, right sticky product graphic */}
        <div
          ref={containerRef}
          className="mt-12 grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10"
        >
          {/* Left column: vertical signal rail + 3 advancing steps */}
          <div className="relative pl-6 sm:pl-8 lg:col-span-5">
            {/* Vertical track behind the moving signal */}
            <div
              aria-hidden="true"
              className="absolute bottom-4 left-2 top-4 w-[2px] rounded-full bg-white/[0.08] sm:left-2.5"
            >
              <motion.div
                style={
                  shouldReduceMotion
                    ? { scaleY: (activeStep + 1) / 3 }
                    : { scaleY: smoothProgress }
                }
                className="h-full w-full origin-top rounded-full bg-gradient-to-b from-indigo-400 via-indigo-500 to-emerald-400"
              />
              {!shouldReduceMotion && (
                <motion.div
                  style={{ top: signalTop }}
                  className="absolute -left-[5px] h-3 w-3 rounded-full border border-indigo-200 bg-indigo-400 shadow-[0_0_14px_rgba(129,140,248,0.95)]"
                />
              )}
            </div>

            <div className="space-y-4">
              {STORY_STEPS.map((step) => {
                const Icon = step.icon;
                const isActive = activeStep === step.index;

                return (
                  <button
                    key={step.number}
                    type="button"
                    onClick={() => setActiveStep(step.index)}
                    aria-pressed={isActive}
                    className={`w-full cursor-pointer rounded-2xl border p-5 text-left transition-colors duration-200 sm:p-6 ${
                      isActive
                        ? "border-indigo-400/45 bg-[#0f1629] shadow-[0_14px_34px_rgba(0,0,0,0.35)]"
                        : "border-white/[0.08] bg-[#0b101d]/80 hover:border-white/[0.16] hover:bg-[#0f1629]/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                            isActive
                              ? "border-indigo-400/40 bg-[#141c31] text-indigo-300"
                              : "border-white/[0.08] bg-[#141c31]/60 text-slate-400"
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span
                          className={`font-mono text-[11.5px] font-semibold uppercase tracking-[0.08em] ${
                            isActive ? "text-indigo-300" : "text-slate-400"
                          }`}
                        >
                          {step.number} · {step.tag}
                        </span>
                      </div>

                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${
                          isActive
                            ? "border-indigo-400/35 bg-indigo-500/20 text-indigo-200"
                            : "border-white/[0.08] bg-white/[0.03] text-slate-400"
                        }`}
                      >
                        {isActive ? "Active" : `Step ${step.number}`}
                      </span>
                    </div>

                    <h3 className="mt-4 font-display text-[17.5px] font-semibold tracking-[-0.015em] text-white">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-slate-300">
                      {step.description}
                    </p>
                    <div
                      className={`mt-4 border-t pt-3 font-mono text-[11px] font-medium ${
                        isActive
                          ? "border-indigo-400/20 text-indigo-300"
                          : "border-white/[0.07] text-slate-400"
                      }`}
                    >
                      {step.metric}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right column: sticky product graphic that transitions with the active step */}
          <div className="lg:sticky lg:top-24 lg:col-span-7">
            <div className="relative overflow-hidden rounded-2xl border border-white/[0.11] bg-[#0b101d] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.08)] sm:p-6">
              <div
                aria-hidden="true"
                className="pp-grid-dark pointer-events-none absolute inset-0 opacity-40"
              />

              {/* Graphic header bar */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md border border-indigo-400/30 bg-indigo-500/15 text-indigo-300">
                    {activeStep === 0 ? (
                      <FileCode2 className="h-3.5 w-3.5" />
                    ) : activeStep === 1 ? (
                      <FlaskConical className="h-3.5 w-3.5" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <span className="font-mono text-[11.5px] font-semibold text-slate-200">
                    {activeStep === 0
                      ? "Step 01 · Policy Blueprint"
                      : activeStep === 1
                        ? "Step 02 · Boundary Test Suite"
                        : "Step 03 · Published Employee Check"}
                  </span>
                </div>

                {/* Compact step pills */}
                <div className="flex items-center gap-1.5">
                  {STORY_STEPS.map((s) => (
                    <button
                      key={s.number}
                      type="button"
                      onClick={() => setActiveStep(s.index)}
                      aria-label={`View step ${s.number}: ${s.tag}`}
                      className={`cursor-pointer rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                        activeStep === s.index
                          ? "border-indigo-400/50 bg-indigo-500/25 text-white"
                          : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {s.number}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic stage content */}
              <div className="relative z-10 mt-5 min-h-[320px]">
                <AnimatePresence mode="wait">
                  {activeStep === 0 && (
                    <motion.div
                      key="step-0"
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-400/25 bg-[#0f1629] px-4 py-3">
                        <div>
                          <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-indigo-300">
                            Draft · Acme Travel &amp; Meals
                          </p>
                          <p className="mt-0.5 text-[14px] font-semibold text-white">
                            Structured Policy Schema
                          </p>
                        </div>
                        <span className="rounded-full border border-amber-400/30 bg-amber-400/15 px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-amber-200">
                          DRAFT · BASE USD
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-white/[0.09] bg-[#0f1629] p-4">
                          <div className="flex items-center justify-between font-mono text-[10.5px] text-slate-400">
                            <span>CATEGORY RULE</span>
                            <span className="text-indigo-300">CAP + RECEIPT</span>
                          </div>
                          <p className="mt-2 font-display text-[15px] font-semibold text-white">
                            Meals
                          </p>
                          <div className="mt-3 space-y-1.5 font-mono text-[11.5px]">
                            <div className="flex justify-between text-slate-300">
                              <span>Max cap</span>
                              <span className="font-semibold text-white">USD 75.00</span>
                            </div>
                            <div className="flex justify-between text-slate-300">
                              <span>Receipt above</span>
                              <span className="font-semibold text-indigo-300">USD 25.00</span>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-xl border border-white/[0.09] bg-[#0f1629] p-4">
                          <div className="flex items-center justify-between font-mono text-[10.5px] text-slate-400">
                            <span>CATEGORY RULE</span>
                            <span className="text-indigo-300">CAP ONLY</span>
                          </div>
                          <p className="mt-2 font-display text-[15px] font-semibold text-white">
                            Local Transit
                          </p>
                          <div className="mt-3 space-y-1.5 font-mono text-[11.5px]">
                            <div className="flex justify-between text-slate-300">
                              <span>Max cap</span>
                              <span className="font-semibold text-white">USD 50.00</span>
                            </div>
                            <div className="flex justify-between text-slate-300">
                              <span>Receipt above</span>
                              <span className="font-semibold text-slate-300">Optional</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-amber-400/25 bg-[#141c31] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-amber-300">
                            Manual-review clause
                          </span>
                          <span className="font-mono text-[10.5px] text-slate-300">
                            Routes to Finance
                          </span>
                        </div>
                        <p className="mt-1.5 text-[13.5px] font-semibold text-white">
                          Alcohol &amp; Client Entertainment
                        </p>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {["wine", "alcohol", "bar", "cocktail"].map((kw) => (
                            <span
                              key={kw}
                              className="rounded-md border border-white/12 bg-[#0b101d] px-2 py-0.5 font-mono text-[11px] text-amber-200"
                            >
                              &quot;{kw}&quot;
                            </span>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {activeStep === 1 && (
                    <motion.div
                      key="step-1"
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/[0.08] px-4 py-3">
                        <div>
                          <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-emerald-300">
                            Pre-publish verification
                          </p>
                          <p className="mt-0.5 text-[14px] font-semibold text-white">
                            4 of 4 boundary assertions passing
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-200">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Publish unlocked
                        </span>
                      </div>

                      <div className="space-y-2">
                        {[
                          {
                            caseLabel: "Meals · $25.00 · No receipt",
                            expected: "APPROVED",
                            detail: "Inclusive receipt boundary (≤ $25.00)",
                          },
                          {
                            caseLabel: "Meals · $25.01 · No receipt",
                            expected: "REJECTED",
                            detail: "Exceeds $25.00 threshold without receipt",
                          },
                          {
                            caseLabel: "Meals · $75.01 · Receipt attached",
                            expected: "REJECTED",
                            detail: "Exceeds $75.00 category spending cap",
                          },
                          {
                            caseLabel: 'Meals · $48.00 · "Client wine"',
                            expected: "NEEDS REVIEW",
                            detail: "Triggers Alcohol manual-review clause",
                          },
                        ].map((test, idx) => (
                          <motion.div
                            key={test.caseLabel}
                            initial={shouldReduceMotion ? false : { opacity: 0, x: -6 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.05, duration: 0.2 }}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0f1629] px-3.5 py-2.5"
                          >
                            <div>
                              <p className="font-mono text-[12px] font-medium text-white">
                                {test.caseLabel}
                              </p>
                              <p className="text-[11.5px] text-slate-400">
                                {test.detail}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="rounded-md border border-white/10 bg-[#141c31] px-2 py-0.5 font-mono text-[10px] text-slate-200">
                                {test.expected}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" />
                                PASS
                              </span>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {activeStep === 2 && (
                    <motion.div
                      key="step-2"
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-400/30 bg-[#0f1629] px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-400/30 bg-[#141c31] text-indigo-300">
                            <Receipt className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-indigo-300">
                              Live employee check · Zero login
                            </p>
                            <p className="text-[13.5px] font-semibold text-white">
                              Meals · USD 24.50 · Sweetgreen
                            </p>
                          </div>
                        </div>
                        <span className="rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-emerald-300">
                          PUBLISHED v2.4
                        </span>
                      </div>

                      {/* Signal connector visual */}
                      <div className="rounded-xl border border-white/[0.08] bg-[#0f1629] p-4">
                        <div className="flex items-center justify-between font-mono text-[10.5px] text-slate-400">
                          <span>DETERMINISTIC EVALUATION PATH</span>
                          <span className="text-emerald-300">4 / 4 GATES CLEARED</span>
                        </div>
                        <div className="mt-3 grid grid-cols-4 gap-2">
                          {["Clauses", "Currency", "Cap", "Receipt"].map((gate) => (
                            <div
                              key={gate}
                              className="rounded-lg border border-emerald-400/25 bg-[#0b101d] px-2 py-2 text-center"
                            >
                              <p className="font-mono text-[10px] font-semibold text-emerald-300">
                                PASS
                              </p>
                              <p className="mt-0.5 text-[11.5px] font-medium text-white">
                                {gate}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/[0.09] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-2.5 py-0.5 text-[12px] font-semibold text-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approved
                          </span>
                          <span className="font-mono text-[11px] text-emerald-200/90">
                            0% LLM guesswork
                          </span>
                        </div>
                        <p className="mt-2 text-[13px] leading-relaxed text-slate-200">
                          Within USD 75.00 Meals cap. No receipt required at or
                          below USD 25.00.
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
