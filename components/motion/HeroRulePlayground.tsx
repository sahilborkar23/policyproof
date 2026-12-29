"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Receipt,
  Sparkles,
  XCircle,
} from "lucide-react";
import { evaluateClaim } from "@/lib/rule-engine";
import type { CategoryRule, UnsupportedClause } from "@/lib/policy-types";
import { RuleGateScanner, type GateStep } from "./RuleGateScanner";

const DEMO_RULES: CategoryRule[] = [
  {
    id: "demo-meals",
    category: "Meals",
    maxAmount: 75,
    receiptRequiredAbove: 25,
    notes: "Receipt required over USD 25.00; hard cap at USD 75.00.",
  },
  {
    id: "demo-transit",
    category: "Local Transit",
    maxAmount: 50,
    receiptRequiredAbove: null,
    notes: "No receipt required up to USD 50.00.",
  },
];

const DEMO_CLAUSES: UnsupportedClause[] = [
  {
    id: "demo-alcohol",
    title: "Alcohol & Client Entertainment",
    triggerKeywords: ["wine", "alcohol", "bar", "cocktail"],
    reason: "Alcohol requires VP/Finance sign-off under company compliance.",
  },
];

interface Preset {
  id: string;
  label: string;
  category: string;
  amount: number;
  currency: "USD" | "EUR";
  hasReceipt: boolean;
  description: string;
}

const PRESETS: Preset[] = [
  {
    id: "lunch",
    label: "Team Lunch · $24.50",
    category: "Meals",
    amount: 24.5,
    currency: "USD",
    hasReceipt: false,
    description: "Team lunch at Sweetgreen",
  },
  {
    id: "overcap",
    label: "Over Cap · $92.00",
    category: "Meals",
    amount: 92,
    currency: "USD",
    hasReceipt: true,
    description: "Dinner at Harbor Bistro",
  },
  {
    id: "wine",
    label: "Client Wine · $48.00",
    category: "Meals",
    amount: 48,
    currency: "USD",
    hasReceipt: true,
    description: "Client dinner with wine",
  },
  {
    id: "fx",
    label: "Foreign FX · €42.00",
    category: "Meals",
    amount: 42,
    currency: "EUR",
    hasReceipt: true,
    description: "Paris client cafe",
  },
];

export function HeroRulePlayground() {
  const shouldReduceMotion = useReducedMotion();
  const [activePreset, setActivePreset] = useState<string>("lunch");
  const [category, setCategory] = useState<string>("Meals");
  const [amount, setAmount] = useState<number>(24.5);
  const [currency, setCurrency] = useState<"USD" | "EUR">("USD");
  const [hasReceipt, setHasReceipt] = useState<boolean>(false);
  const [description, setDescription] = useState<string>("Team lunch at Sweetgreen");

  function applyPreset(preset: Preset) {
    setActivePreset(preset.id);
    setCategory(preset.category);
    setAmount(preset.amount);
    setCurrency(preset.currency);
    setHasReceipt(preset.hasReceipt);
    setDescription(preset.description);
  }

  const evaluation = useMemo(
    () =>
      evaluateClaim({
        policyCurrency: "USD",
        rules: DEMO_RULES,
        unsupportedClauses: DEMO_CLAUSES,
        claim: {
          category,
          amount,
          currency,
          hasReceipt,
          merchant: "Demo Merchant",
          description,
        },
      }),
    [category, amount, currency, hasReceipt, description]
  );

  const gates: GateStep[] = useMemo(() => {
    const clauseMatched = evaluation.matchedClauseId !== null;
    const currencyMismatch = !clauseMatched && currency !== "USD";
    const rule = DEMO_RULES.find((r) => r.category === category);
    const overLimit = !clauseMatched && !currencyMismatch && !!rule && amount > rule.maxAmount;
    const missingReceipt =
      !clauseMatched &&
      !currencyMismatch &&
      !overLimit &&
      !!rule &&
      rule.receiptRequiredAbove !== null &&
      amount > rule.receiptRequiredAbove &&
      !hasReceipt;

    return [
      {
        id: "clause",
        label: "Manual-review clauses",
        detail: clauseMatched
          ? 'Matched keyword in "Alcohol & Client Entertainment"'
          : "No restricted keywords detected",
        status: clauseMatched ? "flag" : "pass",
      },
      {
        id: "currency",
        label: "Policy currency parity (USD)",
        detail: currencyMismatch
          ? `Claim currency (${currency}) requires FX review`
          : "Matches policy base currency (USD)",
        status: clauseMatched ? "pending" : currencyMismatch ? "flag" : "pass",
      },
      {
        id: "limit",
        label: `Category cap (${category} ≤ USD ${rule?.maxAmount.toFixed(2) ?? "75.00"})`,
        detail: overLimit
          ? `USD ${amount.toFixed(2)} exceeds USD ${rule?.maxAmount.toFixed(2)} cap`
          : `Within USD ${rule?.maxAmount.toFixed(2) ?? "75.00"} ceiling`,
        status:
          clauseMatched || currencyMismatch
            ? "pending"
            : overLimit
              ? "fail"
              : "pass",
      },
      {
        id: "receipt",
        label: "Receipt threshold (> USD 25.00)",
        detail: missingReceipt
          ? "Receipt required over USD 25.00 (missing)"
          : hasReceipt
            ? "Receipt attached"
            : "No receipt required at or below USD 25.00",
        status:
          clauseMatched || currencyMismatch || overLimit
            ? "pending"
            : missingReceipt
              ? "fail"
              : "pass",
      },
    ];
  }, [evaluation, currency, category, amount, hasReceipt]);

  const verdictStyle =
    evaluation.decision === "APPROVED"
      ? {
          label: "Approved",
          icon: CheckCircle2,
          border: "border-emerald-400/30",
          bg: "bg-emerald-500/[0.09]",
          badge: "border-emerald-400/30 bg-emerald-400/15 text-emerald-300",
          iconColor: "text-emerald-400",
        }
      : evaluation.decision === "REJECTED"
        ? {
            label: "Rejected",
            icon: XCircle,
            border: "border-rose-400/30",
            bg: "bg-rose-500/[0.09]",
            badge: "border-rose-400/30 bg-rose-400/15 text-rose-300",
            iconColor: "text-rose-400",
          }
        : {
            label: "Needs finance review",
            icon: AlertTriangle,
            border: "border-amber-400/30",
            bg: "bg-amber-500/[0.09]",
            badge: "border-amber-400/30 bg-amber-400/15 text-amber-300",
            iconColor: "text-amber-400",
          };

  const VerdictIcon = verdictStyle.icon;

  return (
    <div className="pp-card-dark overflow-hidden p-5 sm:p-7">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-400/30 bg-indigo-500/15 text-indigo-300">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[13.5px] font-semibold text-white">
              Live Deterministic Rule Engine
            </p>
            <p className="text-[12px] text-slate-400">
              Powered directly by PolicyProof&apos;s rule evaluator — drag controls to test boundaries
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          0% AI · 100% Deterministic
        </span>
      </div>

      {/* Preset scenarios */}
      <div className="mt-4 flex flex-wrap gap-2">
        {PRESETS.map((preset) => {
          const isSelected = activePreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className={`rounded-full border px-3 py-1.5 text-[12px] font-medium transition cursor-pointer ${
                isSelected
                  ? "border-indigo-400/60 bg-indigo-500/20 text-white shadow-[0_0_16px_rgba(99,102,241,0.25)]"
                  : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Two-column interactive body */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Controls */}
        <div className="space-y-4 rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 lg:col-span-5">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label
                htmlFor="demo-amount-slider"
                className="text-[12px] font-medium text-slate-300"
              >
                Expense amount
              </label>
              <span className="font-mono text-[15px] font-semibold tabular-nums text-white">
                {currency} {amount.toFixed(2)}
              </span>
            </div>
            <input
              id="demo-amount-slider"
              type="range"
              min={5}
              max={120}
              step={0.5}
              value={amount}
              onChange={(e) => {
                setActivePreset("custom");
                setAmount(Number(e.target.value));
              }}
              className="pp-slider"
            />
            <div className="mt-1.5 flex justify-between font-mono text-[10.5px] text-slate-400">
              <span>$5</span>
              <span className="text-indigo-300/90">Receipt &gt; $25</span>
              <span className="text-rose-300/90">Cap $75</span>
              <span>$120</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <p className="mb-1.5 text-[11.5px] font-medium text-slate-300">
                Receipt status
              </p>
              <button
                type="button"
                onClick={() => {
                  setActivePreset("custom");
                  setHasReceipt((prev) => !prev);
                }}
                className={`flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-medium transition cursor-pointer ${
                  hasReceipt
                    ? "border-emerald-400/35 bg-emerald-400/15 text-emerald-200"
                    : "border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]"
                }`}
              >
                <Receipt className="h-3.5 w-3.5" />
                {hasReceipt ? "Attached" : "No receipt"}
              </button>
            </div>

            <div>
              <p className="mb-1.5 text-[11.5px] font-medium text-slate-300">
                Currency
              </p>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-white/[0.03] p-0.5">
                {(["USD", "EUR"] as const).map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => {
                      setActivePreset("custom");
                      setCurrency(curr);
                    }}
                    className={`rounded-md py-1.5 font-mono text-[11.5px] font-medium transition cursor-pointer ${
                      currency === curr
                        ? "bg-indigo-500/30 text-white"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {curr}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11.5px] font-medium text-slate-300">
              Expense description
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={description}
                onChange={(e) => {
                  setActivePreset("custom");
                  setDescription(e.target.value);
                }}
                aria-label="Demo expense description"
                className="w-full rounded-lg border border-white/12 bg-white/[0.04] px-3 py-2 text-[12.5px] text-white placeholder-slate-400 focus:border-indigo-400/60 focus:outline-none"
                placeholder="Try typing 'wine'..."
              />
            </div>
          </div>
        </div>

        {/* Live Gate Pipeline + Verdict */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          {/* Animated rule-path trace that fires whenever inputs change */}
          {(() => {
            const stopIdx = gates.findIndex(
              (g) => g.status === "fail" || g.status === "flag"
            );
            const reachedCount = stopIdx === -1 ? gates.length : stopIdx + 1;
            const fillPercent =
              reachedCount <= 1
                ? 14
                : reachedCount === 2
                  ? 42
                  : reachedCount === 3
                    ? 72
                    : 100;
            const traceColor =
              evaluation.decision === "APPROVED"
                ? "from-indigo-400 via-indigo-400 to-emerald-400"
                : evaluation.decision === "REJECTED"
                  ? "from-indigo-400 via-rose-400 to-rose-400"
                  : "from-indigo-400 via-amber-400 to-amber-400";
            const traceKey = `${evaluation.decision}-${reachedCount}-${amount}-${hasReceipt}-${currency}-${description}`;

            return (
              <div className="rounded-xl border border-white/[0.08] bg-[#0b101d] px-3.5 py-2.5">
                <div className="mb-2 flex items-center justify-between font-mono text-[10.5px]">
                  <span className="text-slate-300">RULE PATH TRACE</span>
                  <span className="text-slate-400">
                    {stopIdx === -1
                      ? "All 4 gates passed"
                      : `Stopped at Gate 0${reachedCount}`}
                  </span>
                </div>
                <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <motion.div
                    key={traceKey}
                    initial={
                      shouldReduceMotion
                        ? { width: `${fillPercent}%` }
                        : { width: "0%" }
                    }
                    animate={{ width: `${fillPercent}%` }}
                    transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                    className={`h-full rounded-full bg-gradient-to-r ${traceColor}`}
                  />
                </div>
              </div>
            );
          })()}

          <RuleGateScanner mode="interactive" gates={gates} variant="dark" />

          <AnimatePresence mode="wait">
            <motion.div
              key={`${evaluation.decision}-${evaluation.reason}`}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 8, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className={`rounded-xl border p-4 ${verdictStyle.border} ${verdictStyle.bg}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <VerdictIcon className={`h-4.5 w-4.5 ${verdictStyle.iconColor}`} />
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${verdictStyle.badge}`}
                  >
                    {verdictStyle.label}
                  </span>
                </div>
                <Link
                  href="/check"
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-indigo-300 transition hover:text-white"
                >
                  Test against live policies
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-200">
                {evaluation.reason}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
