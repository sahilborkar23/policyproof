"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  CategoryRule,
  Decision,
  TestClaim,
  UnsupportedClause,
} from "@/lib/policy-types";
import type { PolicyRecord } from "@/lib/policy-store";
import { runTestSuite } from "@/lib/rule-engine";
import { FinanceShell } from "./FinanceShell";
import { FinanceLogin } from "./FinanceLogin";
import { ConfirmDialog } from "./ConfirmDialog";
import { DecisionBadge, PolicyStatusBadge } from "./StatusBadge";
import { useToast } from "./ToastProvider";

type EditorTab = "rules" | "clauses" | "tests";

type DeleteTarget =
  | { kind: "rule"; id: string; label: string }
  | { kind: "clause"; id: string; label: string }
  | { kind: "test"; id: string; label: string }
  | null;

const CURRENCIES = ["USD", "EUR", "GBP", "SGD", "INR"];

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

function serializeDraft(state: {
  name: string;
  companyName: string;
  currency: string;
  rules: CategoryRule[];
  unsupportedClauses: UnsupportedClause[];
  testClaims: TestClaim[];
}): string {
  return JSON.stringify(state);
}

export function PolicyEditor({ policyId }: { policyId: string }) {
  const { notify } = useToast();

  const [authState, setAuthState] = useState<
    "checking" | "unauthenticated" | "authenticated"
  >("checking");
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);

  const [policy, setPolicy] = useState<PolicyRecord | null>(null);
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [rules, setRules] = useState<CategoryRule[]>([]);
  const [unsupportedClauses, setUnsupportedClauses] = useState<
    UnsupportedClause[]
  >([]);
  const [testClaims, setTestClaims] = useState<TestClaim[]>([]);
  const [savedSnapshot, setSavedSnapshot] = useState("");

  const [activeTab, setActiveTab] = useState<EditorTab>("rules");
  const [testFilter, setTestFilter] = useState<"all" | "passing" | "failing">("all");
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [justPublished, setJustPublished] = useState(false);
  const [testPulse, setTestPulse] = useState(0);
  const [validationError, setValidationError] = useState<string | null>(null);

  const hydrateFromPolicy = useCallback((record: PolicyRecord) => {
    setPolicy(record);
    setName(record.name);
    setCompanyName(record.companyName);
    setCurrency(record.currency);
    setRules(record.draftRules);
    setUnsupportedClauses(record.draftUnsupportedClauses);
    setTestClaims(record.draftTestClaims);
    setSavedSnapshot(
      serializeDraft({
        name: record.name,
        companyName: record.companyName,
        currency: record.currency,
        rules: record.draftRules,
        unsupportedClauses: record.draftUnsupportedClauses,
        testClaims: record.draftTestClaims,
      })
    );
  }, []);

  const loadPolicy = useCallback(async () => {
    setLoading(true);
    setNotFoundError(null);
    try {
      const res = await fetch(`/api/finance/policies/${policyId}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        setAuthState("unauthenticated");
        setLoading(false);
        return;
      }
      const data = (await res.json()) as {
        policy?: PolicyRecord;
        error?: string;
      };
      if (!res.ok || !data.policy) {
        setAuthState("authenticated");
        setNotFoundError(data.error ?? "Policy not found.");
        setLoading(false);
        return;
      }
      setAuthState("authenticated");
      hydrateFromPolicy(data.policy);
      setLoading(false);
    } catch {
      setNotFoundError("Unable to load policy. Please retry.");
      setLoading(false);
    }
  }, [policyId, hydrateFromPolicy]);

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      try {
        const res = await fetch(`/api/finance/policies/${policyId}`, {
          cache: "no-store",
        });
        if (!active) return;
        if (res.status === 401) {
          setAuthState("unauthenticated");
          setLoading(false);
          return;
        }
        const data = (await res.json()) as {
          policy?: PolicyRecord;
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !data.policy) {
          setAuthState("authenticated");
          setNotFoundError(data.error ?? "Policy not found.");
          setLoading(false);
          return;
        }
        setAuthState("authenticated");
        hydrateFromPolicy(data.policy);
        setLoading(false);
      } catch {
        if (!active) return;
        setNotFoundError("Unable to load policy. Please retry.");
        setLoading(false);
      }
    }
    void loadInitial();
    return () => {
      active = false;
    };
  }, [policyId, hydrateFromPolicy]);

  const currentSnapshot = useMemo(
    () =>
      serializeDraft({
        name,
        companyName,
        currency,
        rules,
        unsupportedClauses,
        testClaims,
      }),
    [name, companyName, currency, rules, unsupportedClauses, testClaims]
  );

  const isDirty = savedSnapshot !== "" && currentSnapshot !== savedSnapshot;

  const liveTestSummary = useMemo(
    () =>
      runTestSuite({
        policyCurrency: currency,
        rules,
        unsupportedClauses,
        testClaims,
      }),
    [currency, rules, unsupportedClauses, testClaims]
  );

  function validateLocalDraft(): string | null {
    if (!name.trim()) return "Policy name is required.";
    if (!/^[A-Za-z]{3}$/.test(currency.trim())) {
      return "Currency must be a 3-letter ISO code (e.g. USD).";
    }
    if (rules.length === 0) {
      return "Add at least one category spending rule before saving.";
    }
    for (const rule of rules) {
      if (!rule.category.trim()) {
        return "Every category rule must have a category name.";
      }
      if (!Number.isFinite(rule.maxAmount) || rule.maxAmount <= 0) {
        return `Max amount for "${rule.category || "rule"}" must be greater than 0.`;
      }
      if (
        rule.receiptRequiredAbove !== null &&
        (!Number.isFinite(rule.receiptRequiredAbove) ||
          rule.receiptRequiredAbove < 0)
      ) {
        return `Receipt threshold for "${rule.category}" must be 0 or higher.`;
      }
    }
    for (const clause of unsupportedClauses) {
      if (!clause.title.trim()) {
        return "Every unsupported clause needs a title.";
      }
      if (
        clause.triggerKeywords.filter((k) => k.trim().length > 0).length === 0
      ) {
        return `Clause "${clause.title}" needs at least one trigger keyword.`;
      }
      if (!clause.reason.trim()) {
        return `Clause "${clause.title}" needs a review reason.`;
      }
    }
    for (const tc of testClaims) {
      if (!tc.label.trim()) return "Every test claim must have a label.";
      if (!tc.category.trim())
        return `Test "${tc.label}" must specify a category.`;
      if (!Number.isFinite(tc.amount) || tc.amount <= 0) {
        return `Test "${tc.label}" amount must be greater than 0.`;
      }
    }
    return null;
  }

  async function handleSave(): Promise<boolean> {
    const err = validateLocalDraft();
    if (err) {
      setValidationError(err);
      notify({ tone: "error", title: "Validation failed", description: err });
      return false;
    }

    setValidationError(null);
    setSaving(true);
    try {
      const cleanedClauses = unsupportedClauses.map((clause) => ({
        ...clause,
        triggerKeywords: clause.triggerKeywords
          .map((k) => k.trim())
          .filter(Boolean),
      }));

      const res = await fetch(`/api/finance/policies/${policyId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          companyName: companyName.trim() || "Acme Corp",
          currency: currency.trim().toUpperCase(),
          rules,
          unsupportedClauses: cleanedClauses,
          testClaims,
        }),
      });

      const data = (await res.json()) as {
        policy?: PolicyRecord;
        error?: string;
      };

      if (!res.ok || !data.policy) {
        const message = data.error ?? "Failed to save draft.";
        setValidationError(message);
        notify({ tone: "error", title: "Save failed", description: message });
        setSaving(false);
        return false;
      }

      hydrateFromPolicy(data.policy);
      setSaving(false);
      notify({
        tone: "success",
        title: "Draft saved",
        description: "All changes persisted to Supabase.",
      });
      return true;
    } catch {
      notify({
        tone: "error",
        title: "Save failed",
        description: "Network error while saving draft.",
      });
      setSaving(false);
      return false;
    }
  }

  function handleRunTests() {
    setActiveTab("tests");
    setTestPulse((p) => p + 1);
    if (liveTestSummary.total === 0) {
      notify({
        tone: "info",
        title: "No test claims yet",
        description: "Add a boundary test claim to verify your rules.",
      });
      return;
    }
    notify({
      tone: liveTestSummary.failed === 0 ? "success" : "error",
      title: `Tests complete: ${liveTestSummary.passed}/${liveTestSummary.total} passing`,
      description:
        liveTestSummary.failed === 0
          ? "Every test claim matched its expected deterministic decision."
          : `${liveTestSummary.failed} test claim(s) need attention before publishing.`,
    });
  }

  async function handlePublishConfirm() {
    if (isDirty) {
      const saved = await handleSave();
      if (!saved) {
        setPublishDialogOpen(false);
        return;
      }
    }

    setPublishing(true);
    try {
      const res = await fetch(`/api/finance/policies/${policyId}/publish`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        policy?: PolicyRecord;
        error?: string;
      };

      if (!res.ok || !data.policy) {
        notify({
          tone: "error",
          title: "Cannot publish policy",
          description: data.error ?? "Validation failed on server.",
        });
        setPublishing(false);
        setPublishDialogOpen(false);
        return;
      }

      hydrateFromPolicy(data.policy);
      setPublishing(false);
      setPublishDialogOpen(false);
      setJustPublished(true);
      window.setTimeout(() => setJustPublished(false), 3500);
      notify({
        tone: "success",
        title: `Policy published (v${data.policy.publishedVersion})`,
        description:
          "Employees will now evaluate claims against this published snapshot.",
      });
    } catch {
      notify({
        tone: "error",
        title: "Publish failed",
        description: "Network error while publishing.",
      });
      setPublishing(false);
    }
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    if (deleteTarget.kind === "rule") {
      setRules((prev) => prev.filter((r) => r.id !== deleteTarget.id));
    } else if (deleteTarget.kind === "clause") {
      setUnsupportedClauses((prev) =>
        prev.filter((c) => c.id !== deleteTarget.id)
      );
    } else if (deleteTarget.kind === "test") {
      setTestClaims((prev) => prev.filter((t) => t.id !== deleteTarget.id));
    }
    notify({
      tone: "info",
      title: `Removed "${deleteTarget.label}"`,
      description: "Save draft to persist this change.",
    });
    setDeleteTarget(null);
  }

  async function handleLogout() {
    await fetch("/api/finance/auth", { method: "DELETE" });
    setAuthState("unauthenticated");
  }

  if (authState === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fafaf9]">
        <div className="flex items-center gap-2.5 text-[14px] text-[#64748b]">
          <RefreshCw className="h-4 w-4 animate-spin text-[#3730a3]" />
          Loading policy editor…
        </div>
      </div>
    );
  }

  if (authState === "unauthenticated") {
    return (
      <FinanceLogin
        onSuccess={() => {
          setAuthState("authenticated");
          loadPolicy();
        }}
      />
    );
  }

  const canPublish =
    rules.length > 0 && liveTestSummary.failed === 0 && !validationError;

  return (
    <FinanceShell activeNav="all" onLogout={handleLogout}>
      {loading ? (
        <div className="mx-auto max-w-6xl space-y-5 px-5 py-8 sm:px-8">
          <div className="h-8 w-64 animate-pulse rounded-lg bg-[#e6e6e1]" />
          <div className="pp-card h-36 animate-pulse bg-white" />
          <div className="pp-card h-80 animate-pulse bg-white" />
        </div>
      ) : notFoundError || !policy ? (
        <div className="mx-auto max-w-xl px-5 py-20 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="text-[20px] font-semibold text-[#0f172a]">
            Policy unavailable
          </h1>
          <p className="mt-2 text-[14px] text-[#64748b]">
            {notFoundError ?? "This policy could not be found."}
          </p>
          <Link href="/finance" className="pp-btn-secondary mt-6 inline-flex">
            <ArrowLeft className="h-4 w-4" />
            Back to dashboard
          </Link>
        </div>
      ) : (
        <div className="flex flex-col">
          {/* Sticky top bar */}
          <div className="sticky top-0 z-20 border-b border-[#e6e6e1] bg-white/95 backdrop-blur">
            <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <Link
                  href="/finance"
                  aria-label="Back to policies"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e6e6e1] text-[#475569] transition hover:bg-[#f4f4f1] hover:text-[#0f172a]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Link>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display truncate text-[16.5px] font-semibold tracking-[-0.02em] text-[#0f172a]">
                      {name || "Untitled policy"}
                    </h1>
                    <PolicyStatusBadge
                      status={policy.status}
                      version={policy.publishedVersion}
                    />
                    {isDirty && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#fde68a] bg-[#fffbeb] px-2 py-0.5 text-[11px] font-medium text-[#b45309]">
                        Unsaved changes
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRunTests}
                  className="pp-btn-secondary"
                >
                  <Play className="h-3.5 w-3.5 text-[#3730a3]" />
                  Run tests
                  <span
                    className={`ml-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                      liveTestSummary.failed > 0
                        ? "bg-[#fef2f2] text-[#b91c1c]"
                        : "bg-[#ecfdf5] text-[#047857]"
                    }`}
                  >
                    {liveTestSummary.passed}/{liveTestSummary.total}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || !isDirty}
                  className="pp-btn-secondary"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  {saving ? "Saving…" : "Save draft"}
                </button>
                <button
                  type="button"
                  onClick={() => setPublishDialogOpen(true)}
                  disabled={publishing || !canPublish}
                  className="pp-btn-primary"
                  title={
                    !canPublish
                      ? "Resolve failing tests and validation errors before publishing"
                      : "Publish this draft for employee claim checks"
                  }
                >
                  {justPublished ? (
                    <Sparkles className="h-3.5 w-3.5" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  {policy.status === "published" ? "Publish update" : "Publish"}
                </button>
              </div>
            </div>
          </div>

          <div className="mx-auto w-full max-w-6xl space-y-6 px-5 py-7 sm:px-8">
            {/* Published success banner */}
            <AnimatePresence>
              {justPublished && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] px-4 py-3 text-[13.5px] text-[#047857]"
                >
                  <div className="flex items-center gap-2.5 font-medium">
                    <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
                    Policy version v{policy.publishedVersion} is live and
                    isolated from future draft edits.
                  </div>
                  <Link
                    href={`/check/${policy.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#a7f3d0] bg-white/80 px-2.5 py-1 font-mono text-[12px] font-medium text-[#065f46] transition hover:bg-white"
                  >
                    /check/{policy.id}
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Validation error banner */}
            {validationError && (
              <div
                role="alert"
                className="flex items-center gap-2.5 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[13.5px] text-[#b91c1c]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Policy Metadata Card */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="pp-card p-5 sm:p-6"
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="md:col-span-5">
                  <label
                    htmlFor="editor-policy-name"
                    className="mb-1.5 block text-[12.5px] font-medium text-[#475569]"
                  >
                    Policy name
                  </label>
                  <input
                    id="editor-policy-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    className="pp-input"
                  />
                </div>
                <div className="md:col-span-5">
                  <label
                    htmlFor="editor-company-name"
                    className="mb-1.5 block text-[12.5px] font-medium text-[#475569]"
                  >
                    Company name
                  </label>
                  <input
                    id="editor-company-name"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="pp-input"
                  />
                </div>
                <div className="md:col-span-2">
                  <label
                    htmlFor="editor-currency"
                    className="mb-1.5 block text-[12.5px] font-medium text-[#475569]"
                  >
                    Currency
                  </label>
                  <select
                    id="editor-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="pp-input"
                  >
                    {CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                    {!CURRENCIES.includes(currency) && (
                      <option value={currency}>{currency}</option>
                    )}
                  </select>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#f1f1ed] pt-3.5 text-[12px] text-[#64748b]">
                <span>
                  Policy ID:{" "}
                  <code className="font-mono text-[11.5px] text-[#334155]">
                    {policy.id}
                  </code>
                </span>
                <span>
                  Published:{" "}
                  {policy.publishedAt
                    ? new Date(policy.publishedAt).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })
                    : "Not yet published"}
                </span>
                <span className="tabular-nums">
                  {rules.length} rule{rules.length === 1 ? "" : "s"} ·{" "}
                  {unsupportedClauses.length} review clause
                  {unsupportedClauses.length === 1 ? "" : "s"} ·{" "}
                  {testClaims.length} test
                  {testClaims.length === 1 ? "" : "s"}
                </span>
              </div>
            </motion.section>

            {/* Tabs */}
            <div className="border-b border-[#e6e6e1]">
              <div
                className="flex gap-1 overflow-x-auto"
                role="tablist"
                aria-label="Policy editor sections"
              >
                {(
                  [
                    {
                      key: "rules",
                      label: "Category rules",
                      count: rules.length,
                    },
                    {
                      key: "clauses",
                      label: "Unsupported clauses",
                      count: unsupportedClauses.length,
                    },
                    {
                      key: "tests",
                      label: "Test suite",
                      count: `${liveTestSummary.passed}/${liveTestSummary.total}`,
                    },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.key;
                  const failing =
                    tab.key === "tests" && liveTestSummary.failed > 0;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.key)}
                      className={`relative flex shrink-0 items-center gap-2 px-4 py-3 text-[13.5px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "text-[#3730a3]"
                          : "text-[#64748b] hover:text-[#0f172a]"
                      }`}
                    >
                      {tab.label}
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                          failing
                            ? "bg-[#fef2f2] text-[#b91c1c]"
                            : active
                              ? "bg-[#eef2ff] text-[#3730a3]"
                              : "bg-[#efefe9] text-[#64748b]"
                        }`}
                      >
                        {tab.count}
                      </span>
                      {active && (
                        <motion.span
                          layoutId="editor-tab-indicator"
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 34,
                          }}
                          className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#3730a3]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab panels */}
            <AnimatePresence mode="wait">
              {activeTab === "rules" && (
                <motion.section
                  key="tab-rules"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display text-[16.5px] font-semibold tracking-[-0.015em] text-[#0f172a]">
                        Category spending limits
                      </h2>
                      <p className="text-[13px] text-[#64748b]">
                        Claims equal to the limit are approved; claims strictly
                        above it are rejected.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setRules((prev) => [
                          ...prev,
                          {
                            id: makeId("rule"),
                            category: "",
                            maxAmount: 100,
                            receiptRequiredAbove: 25,
                            notes: "",
                          },
                        ])
                      }
                      className="pp-btn-secondary"
                    >
                      <Plus className="h-4 w-4" />
                      Add rule
                    </button>
                  </div>

                  {rules.length === 0 ? (
                    <div className="pp-card px-6 py-12 text-center">
                      <p className="text-[14px] font-medium text-[#0f172a]">
                        No category rules configured
                      </p>
                      <p className="mt-1 text-[13px] text-[#64748b]">
                        Add at least one spending limit rule before saving or
                        publishing.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {rules.map((rule) => {
                        const receiptMode =
                          rule.receiptRequiredAbove === null
                            ? "never"
                            : rule.receiptRequiredAbove === 0
                              ? "always"
                              : "above";

                        return (
                          <div
                            key={rule.id}
                            className="pp-card p-4 sm:p-5 transition-colors hover:border-[#d4d4ce]"
                          >
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-start">
                              <div className="md:col-span-3">
                                <label className="mb-1 block text-[12px] font-medium text-[#64748b]">
                                  Category
                                </label>
                                <input
                                  type="text"
                                  value={rule.category}
                                  placeholder="e.g. Meals"
                                  onChange={(e) =>
                                    setRules((prev) =>
                                      prev.map((item) =>
                                        item.id === rule.id
                                          ? {
                                              ...item,
                                              category: e.target.value,
                                            }
                                          : item
                                      )
                                    )
                                  }
                                  className="pp-input"
                                />
                              </div>

                              <div className="md:col-span-2">
                                <label className="mb-1 block text-[12px] font-medium text-[#64748b]">
                                  Max ({currency})
                                </label>
                                <input
                                  type="number"
                                  min="0.01"
                                  step="0.01"
                                  value={
                                    Number.isFinite(rule.maxAmount)
                                      ? rule.maxAmount
                                      : ""
                                  }
                                  onChange={(e) =>
                                    setRules((prev) =>
                                      prev.map((item) =>
                                        item.id === rule.id
                                          ? {
                                              ...item,
                                              maxAmount: Number(e.target.value),
                                            }
                                          : item
                                      )
                                    )
                                  }
                                  className="pp-input tabular-nums"
                                />
                              </div>

                              <div className="md:col-span-3">
                                <label className="mb-1 block text-[12px] font-medium text-[#64748b]">
                                  Receipt requirement
                                </label>
                                <div className="flex gap-2">
                                  <select
                                    value={receiptMode}
                                    onChange={(e) => {
                                      const mode = e.target.value;
                                      setRules((prev) =>
                                        prev.map((item) => {
                                          if (item.id !== rule.id) return item;
                                          if (mode === "never")
                                            return {
                                              ...item,
                                              receiptRequiredAbove: null,
                                            };
                                          if (mode === "always")
                                            return {
                                              ...item,
                                              receiptRequiredAbove: 0,
                                            };
                                          return {
                                            ...item,
                                            receiptRequiredAbove:
                                              item.receiptRequiredAbove &&
                                              item.receiptRequiredAbove > 0
                                                ? item.receiptRequiredAbove
                                                : 25,
                                          };
                                        })
                                      );
                                    }}
                                    className="pp-input"
                                  >
                                    <option value="above">Above amount</option>
                                    <option value="always">Always</option>
                                    <option value="never">Never</option>
                                  </select>
                                  {receiptMode === "above" && (
                                    <input
                                      type="number"
                                      min="0.01"
                                      step="0.01"
                                      aria-label="Receipt threshold amount"
                                      value={rule.receiptRequiredAbove ?? ""}
                                      onChange={(e) =>
                                        setRules((prev) =>
                                          prev.map((item) =>
                                            item.id === rule.id
                                              ? {
                                                  ...item,
                                                  receiptRequiredAbove: Number(
                                                    e.target.value
                                                  ),
                                                }
                                              : item
                                          )
                                        )
                                      }
                                      className="pp-input w-24 tabular-nums"
                                    />
                                  )}
                                </div>
                              </div>

                              <div className="md:col-span-3">
                                <label className="mb-1 block text-[12px] font-medium text-[#64748b]">
                                  Notes
                                </label>
                                <input
                                  type="text"
                                  value={rule.notes ?? ""}
                                  placeholder="Optional context"
                                  onChange={(e) =>
                                    setRules((prev) =>
                                      prev.map((item) =>
                                        item.id === rule.id
                                          ? { ...item, notes: e.target.value }
                                          : item
                                      )
                                    )
                                  }
                                  className="pp-input"
                                />
                              </div>

                              <div className="flex justify-end md:col-span-1 md:pt-6">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      kind: "rule",
                                      id: rule.id,
                                      label: rule.category || "Untitled rule",
                                    })
                                  }
                                  aria-label={`Delete ${rule.category || "rule"}`}
                                  className="rounded-lg p-2 text-[#94a3b8] transition hover:bg-[#fef2f2] hover:text-[#b91c1c] cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </motion.section>
              )}

              {activeTab === "clauses" && (
                <motion.section
                  key="tab-clauses"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display text-[16.5px] font-semibold tracking-[-0.015em] text-[#0f172a]">
                        Unsupported & manual-review clauses
                      </h2>
                      <p className="text-[13px] text-[#64748b]">
                        Claims matching any keyword are automatically routed to
                        Finance review instead of auto-approval.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setUnsupportedClauses((prev) => [
                          ...prev,
                          {
                            id: makeId("clause"),
                            title: "",
                            triggerKeywords: [""],
                            reason: "",
                          },
                        ])
                      }
                      className="pp-btn-secondary"
                    >
                      <Plus className="h-4 w-4" />
                      Add clause
                    </button>
                  </div>

                  {unsupportedClauses.length === 0 ? (
                    <div className="pp-card flex flex-col items-center px-6 py-12 text-center">
                      <ShieldAlert className="mb-3 h-6 w-6 text-[#94a3b8]" />
                      <p className="text-[14px] font-medium text-[#0f172a]">
                        No manual-review clauses added
                      </p>
                      <p className="mt-1 max-w-sm text-[13px] text-[#64748b]">
                        Add clauses for sensitive items like alcohol,
                        international travel, or client gifts.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {unsupportedClauses.map((clause) => (
                        <div
                          key={clause.id}
                          className="pp-card p-4 sm:p-5 transition-colors hover:border-[#d4d4ce]"
                        >
                          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                            <div className="md:col-span-4">
                              <label className="mb-1 block text-[12px] font-medium text-[#64748b]">
                                Clause title
                              </label>
                              <input
                                type="text"
                                value={clause.title}
                                placeholder="e.g. Alcohol & Client Entertainment"
                                onChange={(e) =>
                                  setUnsupportedClauses((prev) =>
                                    prev.map((item) =>
                                      item.id === clause.id
                                        ? { ...item, title: e.target.value }
                                        : item
                                    )
                                  )
                                }
                                className="pp-input"
                              />
                            </div>
                            <div className="md:col-span-7">
                              <label className="mb-1 block text-[12px] font-medium text-[#64748b]">
                                Trigger keywords (comma-separated)
                              </label>
                              <input
                                type="text"
                                value={clause.triggerKeywords.join(", ")}
                                placeholder="alcohol, wine, beer, bar"
                                onChange={(e) =>
                                  setUnsupportedClauses((prev) =>
                                    prev.map((item) =>
                                      item.id === clause.id
                                        ? {
                                            ...item,
                                            triggerKeywords: e.target.value
                                              .split(",")
                                              .map((s) => s.trimStart()),
                                          }
                                        : item
                                    )
                                  )
                                }
                                className="pp-input"
                              />
                            </div>
                            <div className="flex justify-end md:col-span-1 md:pt-6">
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    kind: "clause",
                                    id: clause.id,
                                    label: clause.title || "Untitled clause",
                                  })
                                }
                                aria-label={`Delete ${clause.title || "clause"}`}
                                className="rounded-lg p-2 text-[#94a3b8] transition hover:bg-[#fef2f2] hover:text-[#b91c1c] cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                            <div className="md:col-span-11">
                              <label className="mb-1 block text-[12px] font-medium text-[#64748b]">
                                Reason shown on review
                              </label>
                              <input
                                type="text"
                                value={clause.reason}
                                placeholder="Explain why Finance must review matching claims"
                                onChange={(e) =>
                                  setUnsupportedClauses((prev) =>
                                    prev.map((item) =>
                                      item.id === clause.id
                                        ? { ...item, reason: e.target.value }
                                        : item
                                    )
                                  )
                                }
                                className="pp-input"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.section>
              )}

              {activeTab === "tests" && (
                <motion.section
                  key="tab-tests"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className="space-y-4"
                >
                  {/* Summary header */}
                  <div className="pp-card flex flex-col gap-4 p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3.5">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                            liveTestSummary.failed > 0
                              ? "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"
                              : liveTestSummary.total > 0
                                ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]"
                                : "border-[#e6e6e1] bg-[#f4f4f1] text-[#64748b]"
                          }`}
                        >
                          <FlaskConical className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="font-display text-[15.5px] font-semibold tracking-[-0.015em] text-[#0f172a] tabular-nums">
                            {liveTestSummary.total === 0
                              ? "No boundary tests configured"
                              : `${liveTestSummary.passed} of ${liveTestSummary.total} tests passing`}
                          </p>
                          <p className="text-[12.5px] text-[#64748b]">
                            {liveTestSummary.failed > 0
                              ? `Fix ${liveTestSummary.failed} failing case(s) before publishing.`
                              : "Evaluated live with the deterministic rule engine (zero AI)."}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleRunTests}
                          className="pp-btn-secondary"
                        >
                          <Play className="h-3.5 w-3.5 text-[#3730a3]" />
                          Rerun suite
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setTestClaims((prev) => [
                              ...prev,
                              {
                                id: makeId("tc"),
                                label: "New boundary test",
                                category: rules[0]?.category || "Meals",
                                amount: rules[0]?.maxAmount ?? 50,
                                currency,
                                hasReceipt: true,
                                merchant: "Demo Vendor",
                                description: "",
                                expectedDecision: "APPROVED",
                              },
                            ])
                          }
                          className="pp-btn-primary"
                        >
                          <Plus className="h-4 w-4" />
                          Add test
                        </button>
                      </div>
                    </div>

                    {liveTestSummary.total > 0 && (
                      <div className="space-y-3 border-t border-[#f1f1ed] pt-3.5">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11.5px]">
                            <span className="font-medium text-[#64748b]">
                              Boundary pass rate
                            </span>
                            <span
                              className={`font-mono font-semibold tabular-nums ${
                                liveTestSummary.failed > 0
                                  ? "text-[#b91c1c]"
                                  : "text-[#047857]"
                              }`}
                            >
                              {Math.round(
                                (liveTestSummary.passed / liveTestSummary.total) *
                                  100
                              )}
                              %
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#efefe9]">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{
                                width: `${Math.round(
                                  (liveTestSummary.passed /
                                    liveTestSummary.total) *
                                    100
                                )}%`,
                              }}
                              transition={{
                                type: "spring",
                                stiffness: 240,
                                damping: 28,
                              }}
                              className={`h-full rounded-full ${
                                liveTestSummary.failed > 0
                                  ? "bg-[#dc2626]"
                                  : "bg-[#059669]"
                              }`}
                            />
                          </div>
                        </div>

                        {/* Quick pass/fail filter pills */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(
                            [
                              { key: "all", label: `All (${liveTestSummary.total})` },
                              { key: "passing", label: `Passing (${liveTestSummary.passed})` },
                              { key: "failing", label: `Failing (${liveTestSummary.failed})` },
                            ] as const
                          ).map((pill) => {
                            const active = testFilter === pill.key;
                            return (
                              <button
                                key={pill.key}
                                type="button"
                                onClick={() => setTestFilter(pill.key)}
                                className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium transition cursor-pointer ${
                                  active
                                    ? pill.key === "failing"
                                      ? "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"
                                      : "border-[#c7d2fe] bg-[#eef2ff] text-[#3730a3]"
                                    : "border-[#e5e5e0] bg-[#f8f8f5] text-[#64748b] hover:text-[#0f172a]"
                                }`}
                              >
                                {pill.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Test results list */}
                  <div key={testPulse} className="space-y-3">
                    {liveTestSummary.results
                      .filter((r) =>
                        testFilter === "passing"
                          ? r.passed
                          : testFilter === "failing"
                            ? !r.passed
                            : true
                      )
                      .map(
                      ({ testClaim, actual, passed }) => (
                        <motion.div
                          key={testClaim.id}
                          initial={{ opacity: 0.85, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.16 }}
                          className={`pp-card border-l-[3px] p-4 sm:p-5 ${
                            passed
                              ? "border-l-[#059669]"
                              : "border-l-[#dc2626]"
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#f1f1ed] pb-3">
                            <div className="flex flex-1 flex-wrap items-center gap-2.5">
                              <span
                                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.04em] ${
                                  passed
                                    ? "bg-[#ecfdf5] text-[#047857]"
                                    : "bg-[#fef2f2] text-[#b91c1c]"
                                }`}
                              >
                                {passed ? "Pass" : "Fail"}
                              </span>
                              <input
                                type="text"
                                value={testClaim.label}
                                onChange={(e) =>
                                  setTestClaims((prev) =>
                                    prev.map((item) =>
                                      item.id === testClaim.id
                                        ? { ...item, label: e.target.value }
                                        : item
                                    )
                                  )
                                }
                                aria-label="Test claim label"
                                className="min-w-[200px] flex-1 rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-[14px] font-medium text-[#0f172a] hover:border-[#e6e6e1] focus:border-[#3730a3] focus:bg-white focus:outline-none"
                              />
                            </div>
                            <div className="flex items-center gap-2 text-[12px]">
                              <span className="text-[#64748b]">Expected:</span>
                              <DecisionBadge
                                decision={testClaim.expectedDecision}
                              />
                              <span className="text-[#cbd5e1]">→</span>
                              <span className="text-[#64748b]">Actual:</span>
                              <DecisionBadge decision={actual.decision} />
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    kind: "test",
                                    id: testClaim.id,
                                    label: testClaim.label || "Test claim",
                                  })
                                }
                                aria-label={`Delete ${testClaim.label}`}
                                className="ml-1 rounded-lg p-1.5 text-[#94a3b8] transition hover:bg-[#fef2f2] hover:text-[#b91c1c] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-6">
                            <div className="sm:col-span-1">
                              <label className="mb-1 block text-[11px] font-medium text-[#64748b]">
                                Category
                              </label>
                              <input
                                type="text"
                                value={testClaim.category}
                                onChange={(e) =>
                                  setTestClaims((prev) =>
                                    prev.map((item) =>
                                      item.id === testClaim.id
                                        ? { ...item, category: e.target.value }
                                        : item
                                    )
                                  )
                                }
                                className="pp-input py-1.5 text-[13px]"
                              />
                            </div>
                            <div className="sm:col-span-1">
                              <label className="mb-1 block text-[11px] font-medium text-[#64748b]">
                                Amount
                              </label>
                              <input
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={
                                  Number.isFinite(testClaim.amount)
                                    ? testClaim.amount
                                    : ""
                                }
                                onChange={(e) =>
                                  setTestClaims((prev) =>
                                    prev.map((item) =>
                                      item.id === testClaim.id
                                        ? {
                                            ...item,
                                            amount: Number(e.target.value),
                                          }
                                        : item
                                    )
                                  )
                                }
                                className="pp-input py-1.5 text-[13px] tabular-nums"
                              />
                            </div>
                            <div className="sm:col-span-1">
                              <label className="mb-1 block text-[11px] font-medium text-[#64748b]">
                                Currency
                              </label>
                              <input
                                type="text"
                                maxLength={3}
                                value={testClaim.currency}
                                onChange={(e) =>
                                  setTestClaims((prev) =>
                                    prev.map((item) =>
                                      item.id === testClaim.id
                                        ? {
                                            ...item,
                                            currency:
                                              e.target.value.toUpperCase(),
                                          }
                                        : item
                                    )
                                  )
                                }
                                className="pp-input py-1.5 text-[13px] font-mono"
                              />
                            </div>
                            <div className="sm:col-span-1">
                              <label className="mb-1 block text-[11px] font-medium text-[#64748b]">
                                Expected
                              </label>
                              <select
                                value={testClaim.expectedDecision}
                                onChange={(e) =>
                                  setTestClaims((prev) =>
                                    prev.map((item) =>
                                      item.id === testClaim.id
                                        ? {
                                            ...item,
                                            expectedDecision: e.target
                                              .value as Decision,
                                          }
                                        : item
                                    )
                                  )
                                }
                                className="pp-input py-1.5 text-[12.5px]"
                              >
                                <option value="APPROVED">Approved</option>
                                <option value="REJECTED">Rejected</option>
                                <option value="NEEDS_FINANCE_REVIEW">
                                  Finance review
                                </option>
                              </select>
                            </div>
                            <div className="sm:col-span-1">
                              <label className="mb-1 block text-[11px] font-medium text-[#64748b]">
                                Description
                              </label>
                              <input
                                type="text"
                                value={testClaim.description ?? ""}
                                placeholder="e.g. Client wine"
                                onChange={(e) =>
                                  setTestClaims((prev) =>
                                    prev.map((item) =>
                                      item.id === testClaim.id
                                        ? {
                                            ...item,
                                            description: e.target.value,
                                          }
                                        : item
                                    )
                                  )
                                }
                                className="pp-input py-1.5 text-[13px]"
                              />
                            </div>
                            <div className="flex items-end sm:col-span-1">
                              <label className="flex h-[34px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#e6e6e1] bg-[#fafaf9] px-2.5 text-[12.5px] font-medium text-[#334155]">
                                <input
                                  type="checkbox"
                                  checked={testClaim.hasReceipt}
                                  onChange={(e) =>
                                    setTestClaims((prev) =>
                                      prev.map((item) =>
                                        item.id === testClaim.id
                                          ? {
                                              ...item,
                                              hasReceipt: e.target.checked,
                                            }
                                          : item
                                      )
                                    )
                                  }
                                  className="h-3.5 w-3.5 rounded border-[#cbd5e1] text-[#3730a3]"
                                />
                                Receipt
                              </label>
                            </div>
                          </div>

                          <p
                            className={`mt-3 rounded-lg px-3 py-2 text-[12.5px] ${
                              passed
                                ? "bg-[#fafaf9] text-[#475569]"
                                : "bg-[#fef2f2] text-[#991b1b]"
                            }`}
                          >
                            <span className="font-medium">Engine reason:</span>{" "}
                            {actual.reason}
                          </p>
                        </motion.div>
                      )
                    )}
                  </div>
                </motion.section>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Remove ${deleteTarget?.kind ?? "item"}?`}
        description={`"${deleteTarget?.label ?? ""}" will be removed from this draft. You can still leave without saving to discard changes.`}
        confirmLabel="Remove"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* Publish confirmation */}
      <ConfirmDialog
        open={publishDialogOpen}
        title={
          policy?.status === "published"
            ? "Publish updated policy snapshot?"
            : "Publish policy for employees?"
        }
        description="Publishing saves an immutable snapshot for the Employee Claim Checker. Future draft edits will stay hidden until you publish again."
        confirmLabel={
          policy?.status === "published" ? "Publish update" : "Publish policy"
        }
        loading={publishing}
        onCancel={() => !publishing && setPublishDialogOpen(false)}
        onConfirm={handlePublishConfirm}
        details={
          <div className="rounded-xl border border-[#e6e6e1] bg-[#fafaf9] p-3.5 text-[12.5px] text-[#334155] space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[#64748b]">Category rules</span>
              <span className="font-medium tabular-nums">{rules.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748b]">Manual-review clauses</span>
              <span className="font-medium tabular-nums">
                {unsupportedClauses.length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748b]">Boundary test status</span>
              <span className="font-medium text-[#047857] tabular-nums">
                {liveTestSummary.passed}/{liveTestSummary.total} passing
              </span>
            </div>
            {isDirty && (
              <p className="pt-1.5 text-[12px] text-[#b45309]">
                Your unsaved draft edits will be saved automatically first.
              </p>
            )}
          </div>
        }
      />
    </FinanceShell>
  );
}
