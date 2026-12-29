"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  CheckCircle2,
  FileClock,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { BrandMark } from "./BrandMark";

export type SidebarFilter = "overview" | "all" | "published" | "drafts";

interface FinanceShellProps {
  activeNav: SidebarFilter;
  onSelectNav?: (filter: SidebarFilter) => void;
  onLogout: () => void;
  counts?: {
    total: number;
    published: number;
    drafts: number;
  };
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  key: SidebarFilter;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "overview", label: "Dashboard", icon: LayoutDashboard },
  { key: "all", label: "All Policies", icon: FileText },
  { key: "published", label: "Published", icon: CheckCircle2 },
  { key: "drafts", label: "Drafts", icon: FileClock },
];

export function FinanceShell({
  activeNav,
  onSelectNav,
  onLogout,
  counts,
  children,
}: FinanceShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  function renderNavContent(onItemClick?: () => void) {
    return (
      <div className="flex h-full flex-col justify-between p-4">
        <div>
          <div className="mb-7 flex items-center justify-between px-2 pt-1">
            <Link href="/finance" onClick={onItemClick}>
              <BrandMark subtitle="Finance Console" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-md p-1 text-[#64748b] hover:bg-[#eaeae3] lg:hidden"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>

          <p className="mb-2 px-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#94a3b8]">
            Workspace
          </p>

          <nav className="space-y-1" aria-label="Finance navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.key;
              const count =
                item.key === "all"
                  ? counts?.total
                  : item.key === "published"
                    ? counts?.published
                    : item.key === "drafts"
                      ? counts?.drafts
                      : undefined;

              const content = (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="finance-nav-pill"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-xl border border-[#c7d2fe] bg-[#eef2ff]"
                    />
                  )}
                  <span className="relative z-10 flex w-full items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-[#4338ca]" : "text-[#64748b]"
                      }`}
                    />
                    <span className="flex-1 text-left">{item.label}</span>
                    {typeof count === "number" && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                          isActive
                            ? "bg-[#e0e7ff] text-[#3730a3]"
                            : "bg-[#eaeae3] text-[#64748b]"
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </span>
                </>
              );

              const className = `relative flex w-full items-center rounded-xl px-2.5 py-2 text-[13.5px] font-medium transition-colors cursor-pointer ${
                isActive
                  ? "text-[#1e1b4b]"
                  : "text-[#475569] hover:bg-[#eaeae3]/70 hover:text-[#0f172a]"
              }`;

              if (onSelectNav) {
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      onSelectNav(item.key);
                      onItemClick?.();
                    }}
                    className={className}
                  >
                    {content}
                  </button>
                );
              }

              return (
                <Link
                  key={item.key}
                  href={`/finance?tab=${item.key}`}
                  onClick={onItemClick}
                  className={className}
                >
                  {content}
                </Link>
              );
            })}
          </nav>

          <div className="mt-6 border-t border-[#e5e5e0] pt-4">
            <p className="mb-2 px-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#94a3b8]">
              Public views
            </p>
            <Link
              href="/check"
              onClick={onItemClick}
              className="flex items-center justify-between rounded-xl px-2.5 py-2 text-[13px] font-medium text-[#475569] transition hover:bg-[#eaeae3]/70 hover:text-[#0f172a]"
            >
              <span>Employee Checker</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#94a3b8]" />
            </Link>
          </div>
        </div>

        <div className="border-t border-[#e5e5e0] pt-4">
          <div className="mb-2 flex items-center gap-2.5 rounded-xl bg-white/70 px-2.5 py-2 border border-[#e5e5e0]">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e0e7ff] font-mono text-[12px] font-semibold text-[#3730a3]">
              FA
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-[#0f172a]">
                Finance Admin
              </p>
              <p className="truncate text-[11.5px] text-[#64748b]">
                Protected session
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium text-[#475569] transition hover:bg-[#fef2f2] hover:text-[#b91c1c] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#f8f8f5]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[252px] shrink-0 border-r border-[#e5e5e0] bg-[#f4f4ef] lg:block">
        {renderNavContent()}
      </aside>

      {/* Mobile sidebar drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-[#07090f]/45 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 h-full w-[260px] border-r border-[#e5e5e0] bg-[#f4f4ef] shadow-xl"
            >
              {renderNavContent(() => setMobileOpen(false))}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile header */}
        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-[#e5e5e0] bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="rounded-lg border border-[#e5e5e0] p-1.5 text-[#334155] hover:bg-[#f2f2ed]"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>
          <BrandMark />
          <div className="w-8" />
        </div>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
