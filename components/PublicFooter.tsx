import React from "react";
import Link from "next/link";
import { BrandMark } from "./BrandMark";

interface PublicFooterProps {
  variant?: "light" | "dark";
}

export function PublicFooter({ variant = "light" }: PublicFooterProps) {
  const isDark = variant === "dark";

  return (
    <footer
      className={
        isDark
          ? "border-t border-white/[0.08] bg-[#07090f] text-slate-300"
          : "border-t border-[#e5e5e0] bg-white"
      }
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="space-y-2.5">
          <BrandMark variant={isDark ? "dark" : "light"} />
          <p
            className={`max-w-sm text-[13px] leading-relaxed ${
              isDark ? "text-slate-400" : "text-[#64748b]"
            }`}
          >
            Deterministic expense policy verification for modern finance teams
            and employees.
          </p>
        </div>

        <div className="flex flex-col gap-4 sm:items-end">
          <div className="flex flex-wrap items-center gap-6 text-[13.5px] font-medium">
            <Link
              href="/#playground"
              className={
                isDark
                  ? "text-slate-300 transition-colors hover:text-white"
                  : "text-[#475569] transition-colors hover:text-[#3730a3]"
              }
            >
              Live engine
            </Link>
            <Link
              href="/check"
              className={
                isDark
                  ? "text-slate-300 transition-colors hover:text-white"
                  : "text-[#334155] transition-colors hover:text-[#3730a3]"
              }
            >
              Check an expense
            </Link>
            <Link
              href="/finance"
              className={
                isDark
                  ? "text-slate-300 transition-colors hover:text-white"
                  : "text-[#334155] transition-colors hover:text-[#3730a3]"
              }
            >
              Finance login
            </Link>
          </div>
          <div
            className={`flex flex-wrap items-center gap-3 text-[12px] ${
              isDark ? "text-slate-400" : "text-[#94a3b8]"
            }`}
          >
            <span
              className={
                isDark
                  ? "inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0f1629] px-2.5 py-0.5 font-mono text-[11px] text-slate-300"
                  : "inline-flex items-center gap-1.5 rounded-full border border-[#e5e5e0] bg-[#f8f8f5] px-2.5 py-0.5 font-mono text-[11px] text-[#475569]"
              }
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isDark ? "bg-emerald-400" : "bg-[#10b981]"
                }`}
              />
              Deterministic Engine · Active
            </span>
            <span>© 2026 PolicyProof. All rights reserved.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
