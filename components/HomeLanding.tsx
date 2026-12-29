"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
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
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Lock,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { PublicNav } from "./PublicNav";
import { PublicFooter } from "./PublicFooter";
import { MagneticButton } from "./motion/MagneticButton";
import { HeroRulePlayground } from "./motion/HeroRulePlayground";
import { HeroPipelineScene } from "./motion/HeroPipelineScene";
import { HowItWorksStory } from "./motion/HowItWorksStory";
import { AmbientParticles } from "./motion/AmbientParticles";
import { ScrollProgressBar } from "./motion/ScrollProgressBar";
import { AnimatedNumber } from "./motion/AnimatedNumber";
import { SpotlightCard } from "./motion/SpotlightCard";

export function HomeLanding() {
  const shouldReduceMotion = useReducedMotion();
  const heroStageRef = useRef<HTMLDivElement>(null);

  // Scroll-responsive atmospheric hero backdrop depth
  const { scrollYProgress: heroBgProgress } = useScroll({
    target: heroStageRef,
    offset: ["start start", "end start"],
  });
  const smoothHeroBg = useSpring(heroBgProgress, { stiffness: 100, damping: 28 });
  const heroBackdropY = useTransform(smoothHeroBg, [0, 1], [0, 84]);

  // Subtle desktop-only cursor light behind the closing CTA card
  const ctaRef = useRef<HTMLDivElement>(null);
  const [ctaPointerInside, setCtaPointerInside] = useState(false);
  const ctaX = useMotionValue(360);
  const ctaY = useMotionValue(110);
  const smoothCtaX = useSpring(ctaX, { stiffness: 120, damping: 24 });
  const smoothCtaY = useSpring(ctaY, { stiffness: 120, damping: 24 });
  const ctaLightBg = useMotionTemplate`radial-gradient(340px circle at ${smoothCtaX}px ${smoothCtaY}px, rgba(99, 102, 241, 0.2), rgba(55, 48, 163, 0.06) 45%, transparent 72%)`;

  function handleCtaPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (shouldReduceMotion || e.pointerType !== "mouse") return;
    const rect = ctaRef.current?.getBoundingClientRect();
    if (!rect) return;
    ctaX.set(e.clientX - rect.left);
    ctaY.set(e.clientY - rect.top);
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#07090f] text-white">
      <ScrollProgressBar />
      <PublicNav active="home" heroDark />

      <main className="flex-1">
        {/* CINEMATIC OBSIDIAN HERO */}
        <section className="relative overflow-hidden bg-[#07090f] text-white">
          {/* Architectural grid + halftone depth + off-screen-pausing particles + scroll-responsive cobalt horizon */}
          <div
            aria-hidden="true"
            className="pp-grid-dark pointer-events-none absolute inset-0 opacity-80"
          />
          <div
            aria-hidden="true"
            className="pp-halftone-dark pointer-events-none absolute inset-0 opacity-25"
          />
          <AmbientParticles count={26} className="opacity-80" />
          <motion.div
            aria-hidden="true"
            style={shouldReduceMotion ? undefined : { y: heroBackdropY }}
            className="pointer-events-none absolute inset-x-0 top-0 h-[520px]"
          >
            <div
              className="pp-horizon-glow absolute left-1/2 top-[-140px] h-[460px] w-[920px] rounded-full"
              style={{
                background:
                  "radial-gradient(ellipse at center, rgba(79,70,229,0.36) 0%, rgba(55,48,163,0.14) 45%, transparent 72%)",
              }}
            />
          </motion.div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-indigo-400/40 to-transparent"
          />

          <div
            ref={heroStageRef}
            className="relative mx-auto max-w-6xl px-5 pb-20 pt-14 sm:px-8 sm:pb-28 sm:pt-20"
          >
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
              {/* Left editorial column — stationary and readable while scrolling */}
              <div className="relative z-20 lg:col-span-5">
                <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3.5 py-1.5 text-[12px] font-medium text-indigo-200 backdrop-blur-md">
                  <ShieldCheck className="h-3.5 w-3.5 text-indigo-400" />
                  <span>Deterministic expense policy verification</span>
                </div>

                <h1 className="font-display text-[40px] font-bold leading-[1.06] tracking-[-0.035em] text-white sm:text-[52px]">
                  <span className="bg-gradient-to-r from-white via-indigo-100 to-emerald-200 bg-clip-text text-transparent">
                    Know where your expense stands.
                  </span>
                </h1>

                <p className="mt-6 max-w-xl text-[16px] leading-[1.7] text-slate-300 sm:text-[17px]">
                  Check your expenses against your company&apos;s published
                  policies before submitting them. Every check runs through a
                  deterministic rule engine—so you get an instant decision and
                  the exact rule behind it.
                </p>

                <div className="mt-9 flex flex-wrap items-center gap-3.5">
                  <MagneticButton>
                    <Link
                      href="/check"
                      className="pp-btn-primary px-6 py-3 text-[14.5px] font-semibold"
                    >
                      Check an expense
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </MagneticButton>

                  <Link
                    href="/#playground"
                    className="pp-btn-dark-ghost px-5 py-3 text-[14.5px]"
                  >
                    Try live rule engine
                  </Link>
                </div>

                <div className="mt-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-6">
                  <div>
                    <p className="font-mono text-[15px] font-semibold text-white">
                      <AnimatedNumber value={100} suffix="%" duration={0.8} />
                    </p>
                    <p className="mt-0.5 text-[12px] text-slate-400">
                      Deterministic rules
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[15px] font-semibold text-white">
                      <AnimatedNumber value={3} suffix=" states" duration={0.65} />
                    </p>
                    <p className="mt-0.5 text-[12px] text-slate-400">
                      Clear audit verdicts
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[15px] font-semibold text-white">
                      Zero login
                    </p>
                    <p className="mt-0.5 text-[12px] text-slate-400">
                      For employee checks
                    </p>
                  </div>
                </div>
              </div>

              {/* Right signature animated pipeline scene — stacks below on mobile */}
              <div className="relative z-10 lg:col-span-7">
                <HeroPipelineScene heroRef={heroStageRef} />
              </div>
            </div>
          </div>

          {/* LIVE INTERACTIVE PLAYGROUND */}
          <div
            id="playground"
            className="relative border-t border-white/[0.08] bg-[#090d17]"
          >
            <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
              <div className="mb-8 max-w-2xl">
                <p className="font-mono text-[11.5px] font-semibold uppercase tracking-[0.12em] text-indigo-400">
                  Interactive Sandbox
                </p>
                <h2 className="mt-2 font-display text-[28px] font-bold tracking-[-0.025em] text-white sm:text-[34px]">
                  Test the deterministic rule engine yourself
                </h2>
                <p className="mt-2.5 text-[15px] leading-relaxed text-slate-300">
                  Slide across exact cent boundaries, toggle receipts, or
                  trigger manual-review clauses. PolicyProof evaluates every
                  gate in strict deterministic order.
                </p>
              </div>

              <HeroRulePlayground />
            </div>
          </div>
        </section>

        {/* HOW IT WORKS — STICKY CONNECTED SCROLL STORY */}
        <HowItWorksStory />

        {/* DECISION OUTCOMES — DISTINCT VISUAL TREATMENTS WITH NON-COLOR LABELS */}
        <section
          id="outcomes"
          className="relative border-t border-white/[0.08] bg-[#090d17] py-20 text-white sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-xl">
              <p className="font-mono text-[11.5px] font-semibold uppercase tracking-[0.12em] text-indigo-400">
                Decision outcomes
              </p>
              <h2 className="mt-2 font-display text-[28px] font-bold tracking-[-0.025em] text-white sm:text-[34px]">
                Every check returns one clear status
              </h2>
              <p className="mt-2.5 text-[15px] leading-relaxed text-slate-300">
                Consistent, transparent results backed by explicit company rules
                instead of ambiguous guesses.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
              {/* 1. APPROVED — Clean cleared-gates treatment with emerald spotlight */}
              <SpotlightCard
                variant="dark"
                spotlightColor="rgba(52, 211, 153, 0.14)"
                className="rounded-2xl border border-emerald-400/25 bg-[#0f1629] shadow-[0_12px_32px_rgba(0,0,0,0.28)] transition-colors duration-200 hover:border-emerald-400/45"
              >
                <article className="relative flex h-full flex-col justify-between p-6">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-emerald-400/80 via-emerald-300 to-emerald-400/40"
                  />
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-400/15 text-emerald-300">
                        <CheckCircle2 className="h-5 w-5" />
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-200">
                        <CheckCircle2 className="h-3 w-3" />
                        Compliant · Cleared
                      </span>
                    </div>

                    <p className="mt-5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-emerald-300">
                      Outcome 01 · Auto-cleared
                    </p>
                    <h3 className="mt-1 font-display text-[19px] font-semibold tracking-[-0.015em] text-white">
                      Approved
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-slate-300">
                      Your expense satisfies the applicable published policy
                      rules, spending limits, and receipt requirements. Policy
                      compliance does not guarantee reimbursement or payment.
                    </p>
                  </div>

                  <div className="mt-6 rounded-xl border border-emerald-400/20 bg-[#0b101d] p-3.5">
                    <div className="flex items-center justify-between font-mono text-[11px] font-medium text-slate-200">
                      <span>Meals · USD 24.50 / 75.00</span>
                      <span className="text-emerald-300">4/4 OK</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.1]">
                      <div className="h-full w-[33%] rounded-full bg-emerald-400" />
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-[10px] text-slate-300">
                      <span className="rounded border border-white/10 bg-[#141c31] px-1.5 py-0.5">
                        ✓ Clauses
                      </span>
                      <span className="rounded border border-white/10 bg-[#141c31] px-1.5 py-0.5">
                        ✓ USD
                      </span>
                      <span className="rounded border border-white/10 bg-[#141c31] px-1.5 py-0.5">
                        ✓ Cap
                      </span>
                      <span className="rounded border border-white/10 bg-[#141c31] px-1.5 py-0.5">
                        ✓ Receipt
                      </span>
                    </div>
                  </div>
                </article>
              </SpotlightCard>

              {/* 2. REJECTED — Hard-stop limit breach treatment with rose spotlight */}
              <SpotlightCard
                variant="dark"
                spotlightColor="rgba(251, 113, 133, 0.14)"
                className="rounded-2xl border border-rose-400/30 bg-[#0f1629] shadow-[0_12px_32px_rgba(0,0,0,0.28)] transition-colors duration-200 hover:border-rose-400/50"
              >
                <article className="relative flex h-full flex-col justify-between p-6">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(90deg, rgba(251,113,133,0.9) 0px, rgba(251,113,133,0.9) 10px, transparent 10px, transparent 16px)",
                    }}
                  />
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-400/35 bg-rose-400/15 text-rose-300">
                        <XCircle className="h-5 w-5" />
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-400/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-rose-200">
                        <XCircle className="h-3 w-3" />
                        Violation · Blocked
                      </span>
                    </div>

                    <p className="mt-5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-rose-300">
                      Outcome 02 · Hard stop
                    </p>
                    <h3 className="mt-1 font-display text-[19px] font-semibold tracking-[-0.015em] text-white">
                      Rejected
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-slate-300">
                      Your expense exceeds a category spending cap or is missing a
                      required receipt above the published threshold. The exact
                      rule is shown clearly.
                    </p>
                  </div>

                  <div className="mt-6 rounded-xl border border-rose-400/25 bg-[#0b101d] p-3.5">
                    <div className="flex items-center justify-between font-mono text-[11px] font-medium text-slate-200">
                      <span>Meals · USD 92.00 / 75.00</span>
                      <span className="font-semibold text-rose-300">+$17.00</span>
                    </div>
                    {/* Cap threshold marker showing breach */}
                    <div className="relative mt-2.5 h-2 w-full rounded-full bg-white/[0.1]">
                      <div className="h-full w-full rounded-full bg-gradient-to-r from-indigo-400/70 via-rose-400 to-rose-500" />
                      <span
                        aria-hidden="true"
                        className="absolute -top-1 left-[76%] h-4 w-[2px] bg-white"
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between font-mono text-[10.5px]">
                      <span className="text-slate-400">Cap: $75.00</span>
                      <span className="font-semibold text-rose-300">
                        BLOCKED AT CAP GATE
                      </span>
                    </div>
                  </div>
                </article>
              </SpotlightCard>

              {/* 3. NEEDS FINANCE REVIEW — Escalation / routing treatment with amber spotlight */}
              <SpotlightCard
                variant="dark"
                spotlightColor="rgba(251, 191, 36, 0.14)"
                className="rounded-2xl border border-amber-400/30 bg-[#0f1629] shadow-[0_12px_32px_rgba(0,0,0,0.28)] transition-colors duration-200 hover:border-amber-400/50"
              >
                <article className="relative flex h-full flex-col justify-between p-6">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-amber-400/80 via-amber-300/60 to-transparent"
                  />
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/15 text-amber-300">
                        <AlertTriangle className="h-5 w-5" />
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                        <AlertTriangle className="h-3 w-3" />
                        Manual check · Escalated
                      </span>
                    </div>

                    <p className="mt-5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-amber-300">
                      Outcome 03 · Finance queue
                    </p>
                    <h3 className="mt-1 font-display text-[19px] font-semibold tracking-[-0.015em] text-white">
                      Needs finance review
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-slate-300">
                      Your expense triggers a special review clause, uses a
                      different currency, or falls outside standard categories and
                      requires Finance verification.
                    </p>
                  </div>

                  <div className="mt-6 rounded-xl border border-amber-400/25 bg-[#0b101d] p-3.5">
                    <div className="flex items-center justify-between font-mono text-[11px] font-medium text-slate-200">
                      <span>Clause · &quot;Alcohol &amp; Entertainment&quot;</span>
                    </div>
                    <div className="mt-2.5 flex items-center gap-2 font-mono text-[10.5px]">
                      <span className="rounded border border-amber-400/35 bg-amber-400/15 px-2 py-0.5 font-semibold text-amber-200">
                        Matched: &quot;wine&quot;
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        →
                      </span>
                      <span className="rounded border border-white/12 bg-[#141c31] px-2 py-0.5 text-slate-200">
                        Finance review
                      </span>
                    </div>
                    <p className="mt-2 text-[11px] text-slate-400">
                      Paused before approval for human sign-off
                    </p>
                  </div>
                </article>
              </SpotlightCard>
            </div>
          </div>
        </section>

        {/* QUIETER OBSIDIAN CLOSING CTA */}
        <section className="border-t border-white/[0.08] bg-[#07090f] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div
              ref={ctaRef}
              onPointerMove={handleCtaPointerMove}
              onPointerEnter={(e) => {
                if (!shouldReduceMotion && e.pointerType === "mouse") {
                  setCtaPointerInside(true);
                }
              }}
              onPointerLeave={() => setCtaPointerInside(false)}
              className="relative"
            >
              {/* Subtle desktop-only cursor light strictly behind the CTA card */}
              {!shouldReduceMotion && (
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-4 z-0 hidden rounded-[28px] transition-opacity duration-300 lg:block"
                  style={{
                    background: ctaLightBg,
                    opacity: ctaPointerInside ? 1 : 0,
                  }}
                />
              )}

              <div className="relative z-10 overflow-hidden rounded-3xl border border-white/[0.11] bg-[#0f1629] p-8 text-white shadow-[0_20px_50px_rgba(0,0,0,0.4)] sm:flex sm:items-center sm:justify-between sm:p-12">
                <div
                  aria-hidden="true"
                  className="pp-grid-dark pointer-events-none absolute inset-0 opacity-35"
                />
                <div
                  aria-hidden="true"
                  className="pp-horizon-glow pointer-events-none absolute left-3/4 top-[-90px] h-56 w-80 rounded-full"
                  style={{
                    background:
                      "radial-gradient(circle, rgba(79,70,229,0.2) 0%, transparent 72%)",
                  }}
                />

                <div className="relative z-10 max-w-lg">
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 font-mono text-[11px] text-indigo-200">
                    <FileSearch className="h-3.5 w-3.5 text-indigo-400" />
                    Live Supabase policies
                  </div>
                  <h2 className="font-display text-[24px] font-bold tracking-[-0.025em] text-white sm:text-[28px]">
                    Ready to verify an expense?
                  </h2>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-slate-300">
                    Run a quick check against your company&apos;s published
                    expense policy—or sign in to the Finance Console to manage
                    rules.
                  </p>
                </div>

                <div className="relative z-10 mt-6 flex flex-wrap items-center gap-3 sm:mt-0">
                  <MagneticButton>
                    <Link
                      href="/check"
                      className="pp-btn-primary px-5 py-2.5 text-[14px] font-semibold"
                    >
                      Check an expense
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </MagneticButton>
                  <Link
                    href="/finance"
                    className="pp-btn-dark-ghost px-4 py-2.5 text-[14px]"
                  >
                    <Lock className="h-3.5 w-3.5 text-slate-300" />
                    Finance login
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter variant="dark" />
    </div>
  );
}
