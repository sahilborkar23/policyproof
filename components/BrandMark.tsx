import React from "react";

interface BrandMarkProps {
  compact?: boolean;
  subtitle?: string;
  variant?: "light" | "dark";
}

export function BrandMark({
  compact = false,
  subtitle,
  variant = "light",
}: BrandMarkProps) {
  const isDark = variant === "dark";

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-xs transition-colors ${
          isDark
            ? "border border-white/15 bg-gradient-to-b from-indigo-500/30 to-indigo-950/80 text-white shadow-[0_0_20px_rgba(99,102,241,0.25)]"
            : "bg-[#0b101d] text-white"
        }`}
        aria-hidden="true"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 2.75L4.75 6v5.25c0 4.66 3.09 8.95 7.25 10 4.16-1.05 7.25-5.34 7.25-10V6L12 2.75Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M8.75 12.25l2.2 2.2 4.3-4.65"
            stroke="#a5b4fc"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-tight">
          <span
            className={`font-display text-[15.5px] font-semibold tracking-[-0.025em] ${
              isDark ? "text-white" : "text-[#0f172a]"
            }`}
          >
            PolicyProof
          </span>
          {subtitle && (
            <span
              className={`text-[11px] font-medium ${
                isDark ? "text-slate-400" : "text-[#64748b]"
              }`}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
