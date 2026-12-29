"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  FileCheck2,
  Receipt,
  ShieldAlert,
  XCircle,
} from "lucide-react";

export type GateStatus = "pass" | "fail" | "flag" | "pending" | "active";

export interface GateStep {
  id: string;
  label: string;
  detail: string;
  status: GateStatus;
}

interface RuleGateScannerProps {
  mode: "interactive" | "scanning";
  gates?: GateStep[];
  variant?: "dark" | "light";
}

const SCANNING_STEPS = [
  {
    id: "clauses",
    label: "Manual-review clauses",
    detail: "Scanning keywords & compliance triggers",
    icon: ShieldAlert,
  },
  {
    id: "currency",
    label: "Policy currency match",
    detail: "Checking ISO currency parity",
    icon: Coins,
  },
  {
    id: "limit",
    label: "Category spending cap",
    detail: "Evaluating inclusive boundary limit",
    icon: FileCheck2,
  },
  {
    id: "receipt",
    label: "Receipt threshold gate",
    detail: "Verifying documentation rule",
    icon: Receipt,
  },
];

export function RuleGateScanner({
  mode,
  gates = [],
  variant = "light",
}: RuleGateScannerProps) {
  const [scanIndex, setScanIndex] = useState(0);

  useEffect(() => {
    if (mode !== "scanning") return;
    const interval = window.setInterval(() => {
      setScanIndex((prev) => (prev < SCANNING_STEPS.length - 1 ? prev + 1 : prev));
    }, 115);
    return () => window.clearInterval(interval);
  }, [mode]);

  const isDark = variant === "dark";

  if (mode === "scanning") {
    return (
      <div
        className={`rounded-2xl border p-6 ${
          isDark
            ? "border-white/10 bg-white/[0.04] text-white"
            : "border-[#c7d2fe] bg-white shadow-sm"
        }`}
        aria-live="polite"
        aria-busy="true"
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#4338ca]">
              Deterministic Rule Engine
            </p>
            <h3 className="mt-1 text-[16px] font-semibold tracking-[-0.015em] text-[#0f172a]">
              Evaluating against published policy…
            </h3>
          </div>
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#6366f1] opacity-60" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-[#4338ca]" />
          </span>
        </div>

        <div className="space-y-2.5">
          {SCANNING_STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isComplete = idx < scanIndex;
            const isActive = idx === scanIndex;
            return (
              <motion.div
                key={step.id}
                initial={{ opacity: 0.4, x: -4 }}
                animate={{
                  opacity: idx <= scanIndex ? 1 : 0.45,
                  x: 0,
                }}
                transition={{ duration: 0.18 }}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                  isActive
                    ? "border-[#c7d2fe] bg-[#eef2ff]/70"
                    : isComplete
                      ? "border-[#a7f3d0] bg-[#ecfdf5]/60"
                      : "border-[#ecece7] bg-[#fafaf8]"
                }`}
              >
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    isComplete
                      ? "bg-[#ecfdf5] text-[#047857]"
                      : isActive
                        ? "bg-[#e0e7ff] text-[#3730a3]"
                        : "bg-[#f1f1ed] text-[#94a3b8]"
                  }`}
                >
                  {isComplete ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Icon className="h-3.5 w-3.5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-[#0f172a]">
                    {step.label}
                  </p>
                  <p className="text-[11.5px] text-[#64748b]">{step.detail}</p>
                </div>
                <span className="font-mono text-[11px] font-medium text-[#64748b]">
                  {isComplete ? "OK" : isActive ? "RUN" : "WAIT"}
                </span>
              </motion.div>
            );
          })}
        </div>
      </div>
    );
  }

  // Interactive mode for landing page live playground
  return (
    <div className="space-y-2">
      {gates.map((gate, idx) => {
        const badgeStyles =
          gate.status === "pass"
            ? isDark
              ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300"
              : "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]"
            : gate.status === "fail"
              ? isDark
                ? "border-rose-400/30 bg-rose-400/10 text-rose-300"
                : "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"
              : gate.status === "flag"
                ? isDark
                  ? "border-amber-400/30 bg-amber-400/10 text-amber-300"
                  : "border-[#fde68a] bg-[#fffbeb] text-[#b45309]"
                : isDark
                  ? "border-white/10 bg-white/[0.03] text-slate-400"
                  : "border-[#e5e5e0] bg-[#f8f8f5] text-[#94a3b8]";

        const rowBorder =
          gate.status === "fail"
            ? isDark
              ? "border-rose-400/30 bg-rose-500/[0.06]"
              : "border-[#fecaca] bg-[#fef2f2]/50"
            : gate.status === "flag"
              ? isDark
                ? "border-amber-400/30 bg-amber-500/[0.06]"
                : "border-[#fde68a] bg-[#fffbeb]/50"
              : isDark
                ? "border-white/[0.08] bg-white/[0.03]"
                : "border-[#ecece7] bg-[#fafaf8]";

        return (
          <motion.div
            key={gate.id}
            layout
            transition={{ duration: 0.2 }}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${rowBorder}`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[10.5px] font-semibold ${
                  isDark
                    ? "bg-white/[0.07] text-slate-300"
                    : "bg-white text-[#475569] border border-[#e5e5e0]"
                }`}
              >
                0{idx + 1}
              </span>
              <div className="min-w-0">
                <p
                  className={`truncate text-[12.5px] font-medium ${
                    isDark ? "text-slate-100" : "text-[#0f172a]"
                  }`}
                >
                  {gate.label}
                </p>
                <p
                  className={`truncate text-[11.5px] ${
                    isDark ? "text-slate-400" : "text-[#64748b]"
                  }`}
                >
                  {gate.detail}
                </p>
              </div>
            </div>

            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-medium ${badgeStyles}`}
            >
              {gate.status === "pass" && <CheckCircle2 className="h-3 w-3" />}
              {gate.status === "fail" && <XCircle className="h-3 w-3" />}
              {gate.status === "flag" && <AlertTriangle className="h-3 w-3" />}
              {gate.status === "pass"
                ? "PASS"
                : gate.status === "fail"
                  ? "BLOCK"
                  : gate.status === "flag"
                    ? "REVIEW"
                    : "SKIP"}
            </span>
          </motion.div>
        );
      })}
    </div>
  );
}
