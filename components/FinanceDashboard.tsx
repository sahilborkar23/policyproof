"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FileClock,
  FilePlus2,
  FileText,
  FlaskConical,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import type { PolicyRecord } from "@/lib/policy-store";
import { runTestSuite } from "@/lib/rule-engine";
import { FinanceLogin } from "./FinanceLogin";
import { FinanceShell, type SidebarFilter } from "./FinanceShell";
import { CreatePolicyModal } from "./CreatePolicyModal";
import { PolicyStatusBadge } from "./StatusBadge";
import { useToast } from "./ToastProvider";
import { AnimatedNumber } from "./motion/AnimatedNumber";
import { SpotlightCard } from "./motion/SpotlightCard";

type SortKey = "updated_desc" | "name_asc" | "status";

function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-5 py-8 sm:px-8">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-48 animate-pulse rounded-lg bg-[#e5e5e0]" />
          <div className="h-4 w-72 animate-pulse rounded-md bg-[#eaeae3]" />
        </div>
        <div className="h-9 w-36 animate-pulse rounded-lg bg-[#e5e5e0]" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="pp-card h-28 animate-pulse bg-white p-5"
          />
        ))}
      </div>
      <div className="pp-card h-72 animate-pulse bg-white" />
    </div>
  );
}

export function FinanceDashboard({
  initialTab = "overview",
}: {
  initialTab?: SidebarFilter;
}) {
  const router = useRouter();
  const { notify } = useToast();

  const [authState, setAuthState] = useState<
    "checking" | "unauthenticated" | "authenticated"
  >("checking");
  const [policies, setPolicies] = useState<PolicyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeNav, setActiveNav] = useState<SidebarFilter>(initialTab);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("updated_desc");
  const [createOpen, setCreateOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const fetchPolicies = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/finance/policies", { cache: "no-store" });
      if (res.status === 401) {
        setAuthState("unauthenticated");
        setLoading(false);
        return;
      }
      const data = (await res.json()) as {
        policies?: PolicyRecord[];
        error?: string;
      };
      if (!res.ok) {
        setLoadError(data.error ?? "Failed to load policies.");
        setLoading(false);
        return;
      }
      setAuthState("authenticated");
      setPolicies(data.policies ?? []);
      setLoading(false);
    } catch {
      setLoadError("Unable to reach the server. Check your connection.");
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      try {
        const res = await fetch("/api/finance/policies", { cache: "no-store" });
        if (!active) return;
        if (res.status === 401) {
          setAuthState("unauthenticated");
          setLoading(false);
          return;
        }
        const data = (await res.json()) as {
          policies?: PolicyRecord[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setLoadError(data.error ?? "Failed to load policies.");
          setLoading(false);
          return;
        }
        setAuthState("authenticated");
        setPolicies(data.policies ?? []);
        setLoading(false);
      } catch {
        if (!active) return;
        setLoadError("Unable to reach the server. Check your connection.");
        setLoading(false);
      }
    }
    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    try {
      await fetch("/api/finance/auth", { method: "DELETE" });
      setPolicies([]);
      setAuthState("unauthenticated");
      notify({
        tone: "info",
        title: "Signed out",
        description: "Your Finance session has been cleared.",
      });
    } catch {
      notify({
        tone: "error",
        title: "Sign out failed",
        description: "Please try again.",
      });
    }
  }

  const enrichedPolicies = useMemo(() => {
    return policies.map((policy) => {
      const testSummary = runTestSuite({
        policyCurrency: policy.currency,
        rules: policy.draftRules,
        unsupportedClauses: policy.draftUnsupportedClauses,
        testClaims: policy.draftTestClaims,
      });
      return {
        policy,
        testSummary,
        needsAttention: testSummary.failed > 0 || policy.draftRules.length === 0,
      };
    });
  }, [policies]);

  const metrics = useMemo(() => {
    const total = enrichedPolicies.length;
    const published = enrichedPolicies.filter(
      (item) => item.policy.status === "published"
    ).length;
    const drafts = total - published;
    const attention = enrichedPolicies.filter(
      (item) => item.needsAttention
    ).length;
    return { total, published, drafts, attention };
  }, [enrichedPolicies]);

  const filteredPolicies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = enrichedPolicies.filter(({ policy }) => {
      if (activeNav === "published" && policy.status !== "published") {
        return false;
      }
      if (activeNav === "drafts" && policy.status !== "draft") {
        return false;
      }
      if (!q) return true;
      return (
        policy.name.toLowerCase().includes(q) ||
        policy.companyName.toLowerCase().includes(q) ||
        policy.currency.toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      if (sortBy === "name_asc") {
        return a.policy.name.localeCompare(b.policy.name);
      }
      if (sortBy === "status") {
        return a.policy.status.localeCompare(b.policy.status);
      }
      return (
        new Date(b.policy.updatedAt).getTime() -
        new Date(a.policy.updatedAt).getTime()
      );
    });
  }, [enrichedPolicies, activeNav, searchQuery, sortBy]);

  if (authState === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f8f5]">
        <div className="flex items-center gap-2.5 text-[14px] text-[#64748b]">
          <RefreshCw className="h-4 w-4 animate-spin text-[#4338ca]" />
          Loading Finance console…
        </div>
      </div>
    );
  }

  if (authState === "unauthenticated") {
    return (
      <FinanceLogin
        onSuccess={() => {
          setAuthState("authenticated");
          notify({
            tone: "success",
            title: "Welcome back",
            description: "Finance session verified.",
          });
          fetchPolicies();
        }}
      />
    );
  }

  const pageTitle =
    activeNav === "published"
      ? "Published policies"
      : activeNav === "drafts"
        ? "Draft policies"
        : activeNav === "all"
          ? "All policies"
          : "Finance overview";

  const statCards = [
    {
      label: "Total policies",
      value: metrics.total,
      hint: "Stored in Supabase",
      icon: FileText,
      tone: "text-[#3730a3] bg-[#eef2ff] border-[#c7d2fe]",
      spotlight: "rgba(79, 70, 229, 0.08)",
    },
    {
      label: "Published",
      value: metrics.published,
      hint: "Live for employees",
      icon: CheckCircle2,
      tone: "text-[#047857] bg-[#ecfdf5] border-[#a7f3d0]",
      spotlight: "rgba(16, 185, 129, 0.09)",
    },
    {
      label: "Drafts",
      value: metrics.drafts,
      hint: "Awaiting review",
      icon: FileClock,
      tone: "text-[#b45309] bg-[#fffbeb] border-[#fde68a]",
      spotlight: "rgba(245, 158, 11, 0.09)",
    },
    {
      label: "Needs attention",
      value: metrics.attention,
      hint: "Failing tests or no rules",
      icon: ShieldAlert,
      tone:
        metrics.attention > 0
          ? "text-[#b91c1c] bg-[#fef2f2] border-[#fecaca]"
          : "text-[#475569] bg-[#f2f2ed] border-[#e5e5e0]",
      spotlight:
        metrics.attention > 0
          ? "rgba(239, 68, 68, 0.09)"
          : "rgba(100, 116, 139, 0.06)",
    },
  ];

  return (
    <FinanceShell
      activeNav={activeNav}
      onSelectNav={setActiveNav}
      onLogout={handleLogout}
      counts={{
        total: metrics.total,
        published: metrics.published,
        drafts: metrics.drafts,
      }}
    >
      {loading && policies.length === 0 ? (
        <DashboardSkeleton />
      ) : (
        <div className="mx-auto max-w-6xl space-y-6 px-5 py-7 sm:px-8 sm:py-9">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
          >
            <div>
              <h1 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[#0f172a]">
                {pageTitle}
              </h1>
              <p className="mt-1 text-[14px] text-[#64748b]">
                Review AI-drafted expense rules, run deterministic boundary
                tests, and publish policies to employees.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={fetchPolicies}
                disabled={loading}
                className="pp-btn-secondary"
                aria-label="Refresh policies"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="pp-btn-primary"
              >
                <Plus className="h-4 w-4" />
                New policy
              </button>
            </div>
          </motion.div>

          {/* Overview KPI cards with AnimatedNumber + SpotlightCard */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {statCards.map((card, index) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.label}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.24,
                    delay: index * 0.04,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <SpotlightCard
                    spotlightColor={card.spotlight}
                    className="pp-card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#d1d1c9]"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-[12.5px] font-medium text-[#64748b]">
                          {card.label}
                        </p>
                        <p className="mt-2 font-display text-[30px] font-bold leading-none tracking-[-0.025em] text-[#0f172a]">
                          <AnimatedNumber value={card.value} />
                        </p>
                      </div>
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl border ${card.tone}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>
                    <p className="mt-3 text-[12px] text-[#94a3b8]">
                      {card.hint}
                    </p>
                  </SpotlightCard>
                </motion.div>
              );
            })}
          </div>

          {/* Load error banner */}
          {loadError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[13.5px] text-[#b91c1c]"
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{loadError}</span>
              </div>
              <button
                type="button"
                onClick={fetchPolicies}
                className="rounded-md border border-[#fecaca] bg-white px-2.5 py-1 text-[12.5px] font-medium text-[#b91c1c] hover:bg-[#fef2f2] cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Policies table card */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.26,
              delay: 0.14,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="pp-card overflow-hidden"
          >
            {/* Toolbar */}
            <div className="flex flex-col gap-3 border-b border-[#e5e5e0] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search policies, company, currency…"
                  className="pp-input pl-10 pr-12"
                  aria-label="Search policies"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#94a3b8] hover:bg-[#f2f2ed] hover:text-[#475569] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <kbd
                    aria-hidden="true"
                    className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[#e5e5e0] bg-[#f8f8f5] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#94a3b8] sm:inline-block"
                  >
                    /
                  </kbd>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center rounded-xl border border-[#e5e5e0] bg-[#f2f2ed] p-0.5 text-[12.5px]">
                  {(
                    [
                      { key: "overview", label: "All" },
                      { key: "published", label: "Published" },
                      { key: "drafts", label: "Drafts" },
                    ] as const
                  ).map((tab) => {
                    const active =
                      tab.key === "overview"
                        ? activeNav === "overview" || activeNav === "all"
                        : activeNav === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveNav(tab.key)}
                        className={`relative rounded-lg px-3 py-1 font-medium transition-colors cursor-pointer ${
                          active
                            ? "text-[#0f172a]"
                            : "text-[#64748b] hover:text-[#0f172a]"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="finance-filter-pill"
                            transition={{
                              type: "spring",
                              stiffness: 420,
                              damping: 32,
                            }}
                            className="absolute inset-0 rounded-lg bg-white shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  aria-label="Sort policies"
                  className="pp-input w-auto py-1.5 text-[13px]"
                >
                  <option value="updated_desc">Recently updated</option>
                  <option value="name_asc">Name (A–Z)</option>
                  <option value="status">Status</option>
                </select>
              </div>
            </div>

            {/* Content */}
            {filteredPolicies.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#e5e5e0] bg-[#f8f8f5] text-[#64748b]">
                  <FilePlus2 className="h-5 w-5" />
                </div>
                <h2 className="font-display text-[16px] font-semibold text-[#0f172a]">
                  {policies.length === 0
                    ? "No policies yet"
                    : "No matching policies"}
                </h2>
                <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-[#64748b]">
                  {policies.length === 0
                    ? "Create your first draft policy here, or send a structured policy from Claude via the PolicyProof MCP server."
                    : "Try clearing your search query or switching the status filter."}
                </p>
                {policies.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="pp-btn-primary mt-5"
                  >
                    <Plus className="h-4 w-4" />
                    Create new policy
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setActiveNav("overview");
                    }}
                    className="pp-btn-secondary mt-5"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left">
                  <thead>
                    <tr className="border-b border-[#e5e5e0] bg-[#f8f8f5] font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748b]">
                      <th className="px-5 py-3">Policy</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Rules / Clauses</th>
                      <th className="px-4 py-3">Boundary tests</th>
                      <th className="px-4 py-3">Updated</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f1ed]">
                    {filteredPolicies.map(({ policy, testSummary }) => {
                      const testsAllPassing =
                        testSummary.total > 0 && testSummary.failed === 0;
                      const testsHaveFailure = testSummary.failed > 0;

                      return (
                        <tr
                          key={policy.id}
                          className="group transition-colors hover:bg-[#f8f8f5]"
                        >
                          <td className="px-5 py-4">
                            <Link
                              href={`/finance/${policy.id}`}
                              className="block"
                            >
                              <p className="text-[14px] font-semibold text-[#0f172a] transition-colors group-hover:text-[#3730a3]">
                                {policy.name}
                              </p>
                              <p className="mt-0.5 text-[12.5px] text-[#64748b]">
                                {policy.companyName} ·{" "}
                                <span className="font-mono text-[12px]">
                                  {policy.currency}
                                </span>
                              </p>
                            </Link>
                          </td>
                          <td className="px-4 py-4">
                            <PolicyStatusBadge
                              status={policy.status}
                              version={policy.publishedVersion}
                            />
                          </td>
                          <td className="px-4 py-4 font-mono text-[12.5px] text-[#334155] tabular-nums">
                            {policy.draftRules.length} rule
                            {policy.draftRules.length === 1 ? "" : "s"}
                            <span className="text-[#94a3b8]"> · </span>
                            {policy.draftUnsupportedClauses.length} clause
                            {policy.draftUnsupportedClauses.length === 1
                              ? ""
                              : "s"}
                          </td>
                          <td className="px-4 py-4">
                            {testSummary.total === 0 ? (
                              <span className="text-[12.5px] text-[#94a3b8]">
                                No tests
                              </span>
                            ) : (
                              <div className="space-y-1.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 font-mono text-[12px] font-medium tabular-nums ${
                                    testsHaveFailure
                                      ? "text-[#b91c1c]"
                                      : testsAllPassing
                                        ? "text-[#047857]"
                                        : "text-[#64748b]"
                                  }`}
                                >
                                  <FlaskConical className="h-3.5 w-3.5" />
                                  {testSummary.passed}/{testSummary.total} passing
                                </span>
                                <div className="h-1 w-24 overflow-hidden rounded-full bg-[#eaeae3]">
                                  <div
                                    className={`h-full rounded-full ${
                                      testsHaveFailure
                                        ? "bg-[#dc2626]"
                                        : "bg-[#059669]"
                                    }`}
                                    style={{
                                      width: `${Math.round(
                                        (testSummary.passed /
                                          Math.max(1, testSummary.total)) *
                                          100
                                      )}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-4 font-mono text-[12px] text-[#64748b] tabular-nums">
                            {formatRelativeDate(policy.updatedAt)}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <Link
                              href={`/finance/${policy.id}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#e5e5e0] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#0f172a] transition group-hover:border-[#c7d2fe] group-hover:bg-[#eef2ff] group-hover:text-[#3730a3]"
                            >
                              Open
                              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </motion.section>
        </div>
      )}

      <CreatePolicyModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(policy) => {
          setCreateOpen(false);
          setPolicies((prev) => [policy, ...prev]);
          notify({
            tone: "success",
            title: "Draft policy created",
            description: `Opening "${policy.name}" in the editor.`,
          });
          router.push(`/finance/${policy.id}`);
        }}
      />
    </FinanceShell>
  );
}
