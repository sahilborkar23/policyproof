"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileCheck2,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { PublishedPolicyRecord } from "@/lib/policy-store";
import type { EvaluationResult } from "@/lib/policy-types";
import { PublicNav } from "./PublicNav";
import { PublicFooter } from "./PublicFooter";
import { RuleGateScanner } from "./motion/RuleGateScanner";

interface CheckApiResponse {
  policyId: string;
  policyName: string;
  companyName: string;
  policyCurrency: string;
  policyVersion: number;
  result: EvaluationResult;
  matchedRule: {
    category: string;
    maxAmount: number;
    receiptRequiredAbove: number | null;
    notes: string;
  } | null;
  matchedClause: {
    title: string;
    reason: string;
  } | null;
}

interface SubmittedClaimSummary {
  category: string;
  amount: number;
  currency: string;
  hasReceipt: boolean;
  merchant: string;
  description: string;
}

function formatReceiptThreshold(
  currency: string,
  threshold: number | null
): string {
  if (threshold === null) return "No receipt required";
  if (threshold === 0) return "Receipt always required";
  return `Receipt over ${currency} ${threshold.toFixed(2)}`;
}

export function EmployeeClaimChecker({
  initialPolicyId,
}: {
  initialPolicyId?: string;
}) {
  const [policies, setPolicies] = useState<PublishedPolicyRecord[]>([]);
  const [loadingPolicies, setLoadingPolicies] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [missingInitialPolicyNotice, setMissingInitialPolicyNotice] =
    useState(false);

  const [selectedPolicyId, setSelectedPolicyId] = useState<string>("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [hasReceipt, setHasReceipt] = useState(true);
  const [merchant, setMerchant] = useState("");
  const [description, setDescription] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlightRef = useRef(false);

  const [evaluation, setEvaluation] = useState<{
    response: CheckApiResponse;
    claim: SubmittedClaimSummary;
  } | null>(null);
  const [detailsExpanded, setDetailsExpanded] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadPublishedPolicies() {
      try {
        const res = await fetch("/api/public/policies", { cache: "no-store" });
        if (!active) return;

        const data = (await res.json()) as {
          policies?: PublishedPolicyRecord[];
          error?: string;
        };

        if (!res.ok) {
          setLoadError(data.error ?? "Unable to load published policies.");
          setLoadingPolicies(false);
          return;
        }

        const list = data.policies ?? [];
        setPolicies(list);

        if (list.length > 0) {
          if (initialPolicyId) {
            const matched = list.find((p) => p.id === initialPolicyId);
            if (matched) {
              setSelectedPolicyId(matched.id);
              setCurrency(matched.currency);
              if (matched.publishedRules[0]) {
                setCategory(matched.publishedRules[0].category);
              }
            } else {
              setMissingInitialPolicyNotice(true);
              setSelectedPolicyId(list[0].id);
              setCurrency(list[0].currency);
              if (list[0].publishedRules[0]) {
                setCategory(list[0].publishedRules[0].category);
              }
            }
          } else {
            setSelectedPolicyId(list[0].id);
            setCurrency(list[0].currency);
            if (list[0].publishedRules[0]) {
              setCategory(list[0].publishedRules[0].category);
            }
          }
        } else if (initialPolicyId) {
          setMissingInitialPolicyNotice(true);
        }

        setLoadingPolicies(false);
      } catch {
        if (!active) return;
        setLoadError(
          "Unable to reach PolicyProof. Please check your connection."
        );
        setLoadingPolicies(false);
      }
    }

    void loadPublishedPolicies();
    return () => {
      active = false;
    };
  }, [initialPolicyId]);

  const activePolicy = useMemo(
    () => policies.find((p) => p.id === selectedPolicyId) ?? null,
    [policies, selectedPolicyId]
  );

  const selectedCategoryRule = useMemo(() => {
    if (!activePolicy || !category.trim()) return null;
    const normalized = category.trim().toLowerCase();
    return (
      activePolicy.publishedRules.find(
        (r) => r.category.trim().toLowerCase() === normalized
      ) ?? null
    );
  }, [activePolicy, category]);

  function handlePolicyChange(newPolicyId: string) {
    setSelectedPolicyId(newPolicyId);
    setEvaluation(null);
    setSubmitError(null);
    const found = policies.find((p) => p.id === newPolicyId);
    if (found) {
      setCurrency(found.currency);
      if (
        found.publishedRules.length > 0 &&
        !found.publishedRules.some(
          (r) => r.category.toLowerCase() === category.trim().toLowerCase()
        )
      ) {
        setCategory(found.publishedRules[0].category);
      }
    }
  }

  function validateForm(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (!selectedPolicyId) {
      errors.policy = "Select a published policy.";
    }
    if (!category.trim()) {
      errors.category = "Enter an expense category.";
    }
    const parsedAmount = Number(amount);
    if (
      !amount.trim() ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0
    ) {
      errors.amount = "Enter a valid amount greater than 0.";
    }
    if (!/^[A-Za-z]{3}$/.test(currency.trim())) {
      errors.currency = "Enter a 3-letter ISO currency code (e.g. USD).";
    }
    return errors;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (inFlightRef.current || submitting) return;

    setSubmitError(null);
    const errors = validateForm();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const claimPayload: SubmittedClaimSummary = {
      category: category.trim(),
      amount: Number(amount),
      currency: currency.trim().toUpperCase(),
      hasReceipt,
      merchant: merchant.trim(),
      description: description.trim(),
    };

    inFlightRef.current = true;
    setSubmitting(true);
    const startedAt = Date.now();

    try {
      const res = await fetch(
        `/api/public/policies/${selectedPolicyId}/check`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(claimPayload),
        }
      );

      const data = (await res.json()) as CheckApiResponse & { error?: string };
      const elapsed = Date.now() - startedAt;
      if (elapsed < 340) {
        await new Promise((resolve) => setTimeout(resolve, 340 - elapsed));
      }

      if (!res.ok || !data.result) {
        setSubmitError(
          data.error ?? "Unable to evaluate this expense right now."
        );
        setSubmitting(false);
        inFlightRef.current = false;
        return;
      }

      setEvaluation({ response: data, claim: claimPayload });
      setDetailsExpanded(true);
      setCopied(false);
      setSubmitting(false);
      inFlightRef.current = false;
    } catch {
      setSubmitError(
        "Network error while checking your expense. Please retry."
      );
      setSubmitting(false);
      inFlightRef.current = false;
    }
  }

  function handleClearForm() {
    setCategory(activePolicy?.publishedRules[0]?.category ?? "");
    setAmount("");
    setCurrency(activePolicy?.currency ?? "USD");
    setHasReceipt(true);
    setMerchant("");
    setDescription("");
    setFieldErrors({});
    setSubmitError(null);
    setEvaluation(null);
    setCopied(false);
  }

  async function handleCopySummary() {
    if (!evaluation) return;
    const { response, claim } = evaluation;
    const label =
      response.result.decision === "APPROVED"
        ? "Approved"
        : response.result.decision === "REJECTED"
          ? "Rejected"
          : "Needs finance review";

    const lines = [
      `PolicyProof Decision: ${label}`,
      `Policy: ${response.policyName} (v${response.policyVersion})`,
      `Expense: ${claim.category} — ${claim.currency} ${claim.amount.toFixed(2)} (${claim.hasReceipt ? "Receipt attached" : "No receipt"})`,
      claim.merchant ? `Merchant: ${claim.merchant}` : null,
      claim.description ? `Description: ${claim.description}` : null,
      `Reason: ${response.result.reason}`,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f8f5] text-[#0f172a]">
      <PublicNav active="check" />

      {/* Subtle architectural header band */}
      <div className="relative overflow-hidden border-b border-[#e5e5e0] bg-white">
        <div
          aria-hidden="true"
          className="pp-grid-light pointer-events-none absolute inset-0 opacity-60"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-56 w-96 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(79,70,229,0.08) 0%, transparent 70%)",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-5 py-7 sm:px-8 sm:py-9">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#64748b] transition-colors hover:text-[#0f172a]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-display text-[28px] font-bold tracking-[-0.025em] text-[#0f172a] sm:text-[34px]">
                Check your expense
              </h1>
              <p className="mt-1 text-[14.5px] text-[#64748b]">
                Verify compliance against your company&apos;s published expense
                policy before submitting a claim.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 self-start rounded-full border border-[#c7d2fe] bg-[#eef2ff] px-3 py-1 text-[12px] font-medium text-[#3730a3] sm:self-auto">
              <ShieldCheck className="h-3.5 w-3.5" />
              Published policies only · Deterministic
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
        {/* Notice if direct /check/[id] link pointed to an unpublished or missing policy */}
        {missingInitialPolicyNotice && (
          <div
            role="status"
            className="mb-6 flex items-start gap-3 rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-[13.5px] text-[#92400e]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
            <div>
              <p className="font-medium">
                The requested policy link is not published yet.
              </p>
              <p className="mt-0.5 text-[12.5px] text-[#a16207]">
                Unpublished drafts are kept private until Finance publishes
                them.
                {policies.length > 0
                  ? " You can check your expense against an active published policy below."
                  : ""}
              </p>
            </div>
          </div>
        )}

        {/* Loading state */}
        {loadingPolicies ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="pp-card h-[440px] animate-pulse bg-white lg:col-span-7" />
            <div className="pp-card h-[340px] animate-pulse bg-white lg:col-span-5" />
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="pp-card flex flex-col items-center px-6 py-16 text-center"
          >
            <AlertCircle className="mb-3 h-7 w-7 text-[#b91c1c]" />
            <h2 className="font-display text-[17px] font-semibold text-[#0f172a]">
              Unable to load policies
            </h2>
            <p className="mt-1.5 max-w-md text-[14px] text-[#64748b]">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="pp-btn-secondary mt-5"
            >
              <RefreshCw className="h-4 w-4" />
              Try again
            </button>
          </div>
        ) : policies.length === 0 ? (
          <div className="pp-card flex flex-col items-center px-6 py-16 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#e5e5e0] bg-[#f8f8f5] text-[#64748b]">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <h2 className="font-display text-[18px] font-semibold text-[#0f172a]">
              No published policies available yet
            </h2>
            <p className="mt-1.5 max-w-md text-[14px] leading-relaxed text-[#64748b]">
              Ask your Finance team to publish an expense policy in the Finance
              Console. Draft policies are never shown here.
            </p>
            <Link href="/finance" className="pp-btn-secondary mt-6">
              Go to Finance login
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Left: Expense Form */}
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="pp-card p-6 sm:p-7 lg:col-span-7"
            >
              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                {/* Policy selector */}
                <div>
                  <label
                    htmlFor="check-policy-select"
                    className="mb-1.5 block text-[13px] font-medium text-[#334155]"
                  >
                    Published policy <span className="text-[#b91c1c]">*</span>
                  </label>
                  <select
                    id="check-policy-select"
                    value={selectedPolicyId}
                    onChange={(e) => handlePolicyChange(e.target.value)}
                    className="pp-input"
                    aria-invalid={Boolean(fieldErrors.policy)}
                  >
                    {policies.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {p.companyName} ({p.currency} · v
                        {p.publishedVersion})
                      </option>
                    ))}
                  </select>
                  {fieldErrors.policy && (
                    <p className="mt-1 text-[12px] text-[#b91c1c]">
                      {fieldErrors.policy}
                    </p>
                  )}
                </div>

                {/* Category */}
                <div>
                  <label
                    htmlFor="check-category-input"
                    className="mb-1.5 block text-[13px] font-medium text-[#334155]"
                  >
                    Expense category <span className="text-[#b91c1c]">*</span>
                  </label>
                  {activePolicy && activePolicy.publishedRules.length > 0 && (
                    <div className="mb-2.5 flex flex-wrap gap-1.5">
                      {activePolicy.publishedRules.map((rule) => {
                        const selected =
                          category.trim().toLowerCase() ===
                          rule.category.trim().toLowerCase();
                        return (
                          <button
                            key={rule.id}
                            type="button"
                            onClick={() => {
                              setCategory(rule.category);
                              if (fieldErrors.category) {
                                setFieldErrors((prev) => ({
                                  ...prev,
                                  category: "",
                                }));
                              }
                            }}
                            className={`rounded-full border px-3 py-1 text-[12px] font-medium transition cursor-pointer ${
                              selected
                                ? "border-[#4338ca] bg-[#eef2ff] text-[#3730a3] shadow-2xs"
                                : "border-[#e5e5e0] bg-[#f8f8f5] text-[#475569] hover:border-[#d1d1c9] hover:bg-white"
                            }`}
                          >
                            {rule.category}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <input
                    id="check-category-input"
                    type="text"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      if (fieldErrors.category) {
                        setFieldErrors((prev) => ({ ...prev, category: "" }));
                      }
                    }}
                    placeholder="e.g. Meals, Local Transit, Software"
                    className="pp-input"
                    aria-invalid={Boolean(fieldErrors.category)}
                  />
                  {fieldErrors.category ? (
                    <p className="mt-1 text-[12px] text-[#b91c1c]">
                      {fieldErrors.category}
                    </p>
                  ) : (
                    <p className="mt-1.5 text-[12px] text-[#94a3b8]">
                      Choose a covered category above or type another category
                      to check whether Finance review is required.
                    </p>
                  )}
                </div>

                {/* Amount & Currency */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                      <label
                        htmlFor="check-amount-input"
                        className="block text-[13px] font-medium text-[#334155]"
                      >
                        Expense amount <span className="text-[#b91c1c]">*</span>
                      </label>
                      {selectedCategoryRule && activePolicy && (
                        <span className="rounded-md border border-[#e5e5e0] bg-[#f8f8f5] px-2 py-0.5 font-mono text-[11px] font-medium text-[#475569] tabular-nums">
                          Cap: {activePolicy.currency}{" "}
                          {selectedCategoryRule.maxAmount.toFixed(2)}
                        </span>
                      )}
                    </div>
                    <input
                      id="check-amount-input"
                      type="number"
                      min="0.01"
                      step="0.01"
                      inputMode="decimal"
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.target.value);
                        if (fieldErrors.amount) {
                          setFieldErrors((prev) => ({ ...prev, amount: "" }));
                        }
                      }}
                      placeholder="0.00"
                      className="pp-input font-mono tabular-nums"
                      aria-invalid={Boolean(fieldErrors.amount)}
                    />
                    {fieldErrors.amount && (
                      <p className="mt-1 text-[12px] text-[#b91c1c]">
                        {fieldErrors.amount}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="check-currency-input"
                      className="mb-1.5 block text-[13px] font-medium text-[#334155]"
                    >
                      Currency <span className="text-[#b91c1c]">*</span>
                    </label>
                    <input
                      id="check-currency-input"
                      type="text"
                      maxLength={3}
                      value={currency}
                      onChange={(e) => {
                        setCurrency(e.target.value.toUpperCase());
                        if (fieldErrors.currency) {
                          setFieldErrors((prev) => ({ ...prev, currency: "" }));
                        }
                      }}
                      placeholder="USD"
                      className="pp-input font-mono uppercase"
                      aria-invalid={Boolean(fieldErrors.currency)}
                    />
                    {fieldErrors.currency && (
                      <p className="mt-1 text-[12px] text-[#b91c1c]">
                        {fieldErrors.currency}
                      </p>
                    )}
                  </div>
                </div>

                {/* Animated Segmented Receipt Toggle */}
                <div>
                  <span className="mb-1.5 block text-[13px] font-medium text-[#334155]">
                    Receipt status <span className="text-[#b91c1c]">*</span>
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#e5e5e0] bg-[#f2f2ed] p-1">
                    {[
                      {
                        value: true,
                        label: "Receipt attached",
                        icon: CheckCircle2,
                      },
                      { value: false, label: "No receipt", icon: XCircle },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const active = hasReceipt === opt.value;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setHasReceipt(opt.value)}
                          aria-pressed={active}
                          className={`relative flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                            active
                              ? "text-[#1e1b4b]"
                              : "text-[#64748b] hover:text-[#0f172a]"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="receipt-toggle-pill"
                              transition={{
                                type: "spring",
                                stiffness: 420,
                                damping: 32,
                              }}
                              className="absolute inset-0 rounded-lg border border-[#c7d2fe] bg-white shadow-xs"
                            />
                          )}
                          <span className="relative z-10 flex items-center gap-2">
                            <Icon
                              className={`h-4 w-4 ${
                                active ? "text-[#4338ca]" : "text-[#94a3b8]"
                              }`}
                            />
                            {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Merchant & Description */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="check-merchant-input"
                      className="mb-1.5 block text-[13px] font-medium text-[#334155]"
                    >
                      Merchant or vendor{" "}
                      <span className="font-normal text-[#94a3b8]">
                        (optional)
                      </span>
                    </label>
                    <input
                      id="check-merchant-input"
                      type="text"
                      value={merchant}
                      onChange={(e) => setMerchant(e.target.value)}
                      placeholder="e.g. Sweetgreen, Uber"
                      className="pp-input"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="check-description-input"
                      className="mb-1.5 block text-[13px] font-medium text-[#334155]"
                    >
                      Expense description{" "}
                      <span className="font-normal text-[#94a3b8]">
                        (optional)
                      </span>
                    </label>
                    <input
                      id="check-description-input"
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="e.g. Team lunch or client dinner"
                      className="pp-input"
                    />
                  </div>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-[13px] text-[#b91c1c]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f1f1ed] pt-5">
                  <button
                    type="button"
                    onClick={handleClearForm}
                    disabled={submitting}
                    className="pp-btn-secondary"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Clear form
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="pp-btn-primary px-6 py-2.5"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Evaluating rules…
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        Check expense
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.section>

            {/* Right: Scanning State OR Choreographed Result Card OR Published Policy Summary */}
            <div className="space-y-5 lg:col-span-5">
              <AnimatePresence mode="wait">
                {submitting ? (
                  <motion.div
                    key="evaluating-scanner"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                  >
                    <RuleGateScanner mode="scanning" variant="light" />
                  </motion.div>
                ) : evaluation ? (
                  <motion.section
                    key={`${evaluation.response.policyId}-${evaluation.response.result.decision}-${evaluation.claim.amount}-${evaluation.claim.category}-${evaluation.claim.hasReceipt}`}
                    initial={{ opacity: 0, y: 14, scale: 0.985 }}
                    animate={
                      evaluation.response.result.decision === "REJECTED"
                        ? {
                            opacity: 1,
                            y: 0,
                            scale: 1,
                            x: [0, -5, 5, -3, 2, 0],
                          }
                        : { opacity: 1, y: 0, scale: 1 }
                    }
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                    aria-live="polite"
                    className={`relative overflow-hidden rounded-2xl border bg-white p-6 shadow-[0_14px_40px_rgba(15,23,42,0.08)] ${
                      evaluation.response.result.decision === "APPROVED"
                        ? "border-[#a7f3d0]"
                        : evaluation.response.result.decision === "REJECTED"
                          ? "border-[#fecaca]"
                          : "border-[#fde68a]"
                    }`}
                  >
                    {/* Top semantic bar */}
                    <div
                      aria-hidden="true"
                      className={`absolute left-0 right-0 top-0 h-1 ${
                        evaluation.response.result.decision === "APPROVED"
                          ? "bg-gradient-to-r from-[#10b981] via-[#34d399] to-[#059669]"
                          : evaluation.response.result.decision === "REJECTED"
                            ? "bg-gradient-to-r from-[#ef4444] via-[#f43f5e] to-[#dc2626]"
                            : "bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#d97706]"
                      }`}
                    />

                    {/* Decision Header */}
                    {(() => {
                      const decision = evaluation.response.result.decision;
                      const config =
                        decision === "APPROVED"
                          ? {
                              label: "Approved",
                              subtitle:
                                "This expense complies with the published policy rules.",
                              iconBox:
                                "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]",
                              pill: "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]",
                              guidance:
                                "Next step: Submit this expense through your standard reimbursement workflow. Note that a policy compliance pass does not guarantee reimbursement or payment.",
                            }
                          : decision === "REJECTED"
                            ? {
                                label: "Rejected",
                                subtitle:
                                  "This expense does not meet a published policy requirement.",
                                iconBox:
                                  "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]",
                                pill: "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]",
                                guidance:
                                  "If a receipt was missing, attach a valid receipt before resubmitting. If the expense exceeds the published limit, contact Finance before incurring or submitting it.",
                              }
                            : {
                                label: "Needs finance review",
                                subtitle:
                                  "This expense cannot be auto-approved and requires Finance verification.",
                                iconBox:
                                  "border-[#fde68a] bg-[#fffbeb] text-[#b45309]",
                                pill: "border-[#fde68a] bg-[#fffbeb] text-[#b45309]",
                                guidance:
                                  "Next step: Route this expense to your Finance team with supporting context for manual review.",
                              };

                      const matchedRule = evaluation.response.matchedRule;
                      const ratioPct = matchedRule
                        ? Math.min(
                            100,
                            Math.round(
                              (evaluation.claim.amount /
                                Math.max(matchedRule.maxAmount, 0.01)) *
                                100
                            )
                          )
                        : null;

                      return (
                        <>
                          <div className="flex items-start justify-between gap-3 pt-1">
                            <div className="flex items-start gap-3.5">
                              <div
                                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${config.iconBox}`}
                              >
                                {decision === "APPROVED" ? (
                                  <svg
                                    width="22"
                                    height="22"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    aria-hidden="true"
                                  >
                                    <circle
                                      cx="12"
                                      cy="12"
                                      r="9.5"
                                      stroke="currentColor"
                                      strokeWidth="1.75"
                                      opacity="0.28"
                                    />
                                    <motion.path
                                      d="M8 12.5l2.6 2.6 5.4-5.8"
                                      stroke="currentColor"
                                      strokeWidth="2.1"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      initial={{ pathLength: 0 }}
                                      animate={{ pathLength: 1 }}
                                      transition={{
                                        duration: 0.42,
                                        delay: 0.08,
                                        ease: [0.22, 1, 0.36, 1],
                                      }}
                                    />
                                  </svg>
                                ) : decision === "REJECTED" ? (
                                  <XCircle className="h-5.5 w-5.5" />
                                ) : (
                                  <AlertTriangle className="h-5.5 w-5.5" />
                                )}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${config.pill}`}
                                  >
                                    {decision === "NEEDS_FINANCE_REVIEW" && (
                                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#d97706]" />
                                    )}
                                    {config.label}
                                  </span>
                                </div>
                                <p className="mt-1.5 text-[13.5px] leading-snug text-[#475569]">
                                  {config.subtitle}
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* 4-Gate deterministic trace strip */}
                          {(() => {
                            const clauseFlagged =
                              evaluation.response.matchedClause !== null ||
                              evaluation.response.result.matchedClauseId !==
                                null;
                            const currencyFlagged =
                              !clauseFlagged &&
                              evaluation.claim.currency.toUpperCase() !==
                                evaluation.response.policyCurrency.toUpperCase();
                            const categoryMissing =
                              !clauseFlagged &&
                              !currencyFlagged &&
                              !matchedRule;
                            const capFailed =
                              !clauseFlagged &&
                              !currencyFlagged &&
                              Boolean(matchedRule) &&
                              evaluation.claim.amount >
                                (matchedRule?.maxAmount ?? Infinity);
                            const receiptFailed =
                              !clauseFlagged &&
                              !currencyFlagged &&
                              Boolean(matchedRule) &&
                              !capFailed &&
                              decision === "REJECTED";

                            const traceGates: Array<{
                              step: string;
                              label: string;
                              state: "pass" | "fail" | "flag" | "skip";
                            }> = [
                              {
                                step: "01",
                                label: "Clauses",
                                state: clauseFlagged ? "flag" : "pass",
                              },
                              {
                                step: "02",
                                label: "Currency",
                                state: clauseFlagged
                                  ? "skip"
                                  : currencyFlagged
                                    ? "flag"
                                    : "pass",
                              },
                              {
                                step: "03",
                                label: "Cap",
                                state:
                                  clauseFlagged || currencyFlagged
                                    ? "skip"
                                    : categoryMissing
                                      ? "flag"
                                      : capFailed
                                        ? "fail"
                                        : "pass",
                              },
                              {
                                step: "04",
                                label: "Receipt",
                                state:
                                  clauseFlagged ||
                                  currencyFlagged ||
                                  categoryMissing ||
                                  capFailed
                                    ? "skip"
                                    : receiptFailed
                                      ? "fail"
                                      : "pass",
                              },
                            ];

                            return (
                              <div className="mt-4 grid grid-cols-4 gap-1.5">
                                {traceGates.map((g) => (
                                  <div
                                    key={g.step}
                                    className={`rounded-lg border px-2 py-1.5 text-center font-mono text-[10.5px] font-medium ${
                                      g.state === "pass"
                                        ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]"
                                        : g.state === "fail"
                                          ? "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"
                                          : g.state === "flag"
                                            ? "border-[#fde68a] bg-[#fffbeb] text-[#b45309]"
                                            : "border-[#ecece7] bg-[#f8f8f5] text-[#94a3b8]"
                                    }`}
                                  >
                                    <span className="block text-[9.5px] opacity-75">
                                      {g.step}
                                    </span>
                                    <span>{g.label}</span>
                                  </div>
                                ))}
                              </div>
                            );
                          })()}

                          {/* Exact deterministic reason */}
                          <div className="mt-3.5 rounded-xl border border-[#e5e5e0] bg-[#f8f8f5] p-4">
                            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.07em] text-[#64748b]">
                              Decision explanation
                            </p>
                            <p className="mt-1.5 text-[14px] font-medium leading-relaxed text-[#0f172a]">
                              {evaluation.response.result.reason}
                            </p>

                            {/* Visual cap comparison bar when a rule matched */}
                            {matchedRule && ratioPct !== null && (
                              <div className="mt-3.5 border-t border-[#e5e5e0] pt-3">
                                <div className="flex items-center justify-between font-mono text-[11.5px] tabular-nums">
                                  <span className="text-[#475569]">
                                    Claim: {evaluation.claim.currency}{" "}
                                    {evaluation.claim.amount.toFixed(2)}
                                  </span>
                                  <span className="font-medium text-[#0f172a]">
                                    Cap: {evaluation.response.policyCurrency}{" "}
                                    {matchedRule.maxAmount.toFixed(2)}
                                  </span>
                                </div>
                                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#e5e5e0]">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${ratioPct}%` }}
                                    transition={{
                                      duration: 0.48,
                                      ease: [0.22, 1, 0.36, 1],
                                    }}
                                    className={`h-full rounded-full ${
                                      evaluation.claim.amount >
                                      matchedRule.maxAmount
                                        ? "bg-[#ef4444]"
                                        : decision === "APPROVED"
                                          ? "bg-[#10b981]"
                                          : "bg-[#f59e0b]"
                                    }`}
                                  />
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Expense summary */}
                          <dl className="mt-4 space-y-2 border-t border-[#f1f1ed] pt-4 text-[13px]">
                            <div className="flex justify-between gap-4">
                              <dt className="text-[#64748b]">Policy</dt>
                              <dd className="text-right font-medium text-[#0f172a]">
                                {evaluation.response.policyName}{" "}
                                <span className="font-mono text-[12px] text-[#64748b]">
                                  (v{evaluation.response.policyVersion})
                                </span>
                              </dd>
                            </div>
                            <div className="flex justify-between gap-4">
                              <dt className="text-[#64748b]">Expense</dt>
                              <dd className="text-right font-mono text-[12.5px] font-medium text-[#0f172a] tabular-nums">
                                {evaluation.claim.category} ·{" "}
                                {evaluation.claim.currency}{" "}
                                {evaluation.claim.amount.toFixed(2)}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-4">
                              <dt className="text-[#64748b]">Receipt</dt>
                              <dd className="text-right text-[#334155]">
                                {evaluation.claim.hasReceipt
                                  ? "Attached"
                                  : "Not attached"}
                              </dd>
                            </div>
                            {evaluation.claim.merchant && (
                              <div className="flex justify-between gap-4">
                                <dt className="text-[#64748b]">Merchant</dt>
                                <dd className="text-right text-[#334155]">
                                  {evaluation.claim.merchant}
                                </dd>
                              </div>
                            )}
                          </dl>

                          {/* Expandable rule / clause details */}
                          {(evaluation.response.matchedRule ||
                            evaluation.response.matchedClause) && (
                            <div className="mt-4 border-t border-[#f1f1ed] pt-3">
                              <button
                                type="button"
                                onClick={() =>
                                  setDetailsExpanded((prev) => !prev)
                                }
                                className="flex w-full items-center justify-between text-[12.5px] font-medium text-[#475569] hover:text-[#0f172a] cursor-pointer"
                              >
                                <span>Matched policy condition</span>
                                {detailsExpanded ? (
                                  <ChevronUp className="h-4 w-4" />
                                ) : (
                                  <ChevronDown className="h-4 w-4" />
                                )}
                              </button>

                              <AnimatePresence initial={false}>
                                {detailsExpanded && (
                                  <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    exit={{ opacity: 0, height: 0 }}
                                    transition={{ duration: 0.16 }}
                                    className="overflow-hidden"
                                  >
                                    {evaluation.response.matchedRule && (
                                      <div className="mt-2.5 space-y-1 rounded-lg border border-[#e5e5e0] bg-[#f8f8f5] p-3 text-[12.5px] text-[#334155]">
                                        <p className="font-medium text-[#0f172a]">
                                          Category rule:{" "}
                                          {
                                            evaluation.response.matchedRule
                                              .category
                                          }
                                        </p>
                                        <p className="font-mono text-[12px] tabular-nums">
                                          Limit:{" "}
                                          {evaluation.response.policyCurrency}{" "}
                                          {evaluation.response.matchedRule.maxAmount.toFixed(
                                            2
                                          )}
                                        </p>
                                        <p>
                                          {formatReceiptThreshold(
                                            evaluation.response.policyCurrency,
                                            evaluation.response.matchedRule
                                              .receiptRequiredAbove
                                          )}
                                        </p>
                                      </div>
                                    )}
                                    {evaluation.response.matchedClause && (
                                      <div className="mt-2.5 space-y-1 rounded-lg border border-[#fde68a] bg-[#fffbeb] p-3 text-[12.5px] text-[#92400e]">
                                        <p className="font-medium">
                                          Manual-review clause:{" "}
                                          {
                                            evaluation.response.matchedClause
                                              .title
                                          }
                                        </p>
                                        <p>
                                          {
                                            evaluation.response.matchedClause
                                              .reason
                                          }
                                        </p>
                                      </div>
                                    )}
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          )}

                          {/* Guidance */}
                          <p className="mt-4 rounded-xl bg-[#f8f8f5] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#475569]">
                            {config.guidance}
                          </p>

                          {/* Actions */}
                          <div className="mt-5 flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              onClick={handleCopySummary}
                              className="pp-btn-secondary flex-1"
                            >
                              {copied ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-[#047857]" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  Copy summary
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={handleClearForm}
                              className="pp-btn-primary flex-1"
                            >
                              Check another
                            </button>
                          </div>
                        </>
                      );
                    })()}
                  </motion.section>
                ) : (
                  <motion.section
                    key="policy-reference"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="pp-card p-6"
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-[#f1f1ed] pb-4">
                      <div>
                        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4338ca]">
                          Active published policy
                        </p>
                        <h2 className="mt-1 font-display text-[17px] font-semibold text-[#0f172a]">
                          {activePolicy?.name}
                        </h2>
                        <p className="mt-0.5 text-[12.5px] text-[#64748b]">
                          {activePolicy?.companyName} ·{" "}
                          <span className="font-mono">
                            {activePolicy?.currency}
                          </span>{" "}
                          · Version {activePolicy?.publishedVersion}
                        </p>
                      </div>
                    </div>

                    {activePolicy && (
                      <div className="mt-4 space-y-4">
                        <div>
                          <p className="mb-2 text-[12px] font-semibold text-[#475569]">
                            Covered categories
                          </p>
                          <div className="space-y-2">
                            {activePolicy.publishedRules.map((rule) => {
                              const isSelected =
                                category.trim().toLowerCase() ===
                                rule.category.trim().toLowerCase();
                              return (
                                <button
                                  key={rule.id}
                                  type="button"
                                  onClick={() => {
                                    setCategory(rule.category);
                                    if (fieldErrors.category) {
                                      setFieldErrors((prev) => ({
                                        ...prev,
                                        category: "",
                                      }));
                                    }
                                  }}
                                  className={`w-full rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                                    isSelected
                                      ? "border-[#c7d2fe] bg-[#eef2ff]/70 shadow-2xs"
                                      : "border-[#ecece7] bg-[#f8f8f5] hover:border-[#d1d1c9] hover:bg-white"
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 text-[13px]">
                                    <span
                                      className={`font-medium ${
                                        isSelected
                                          ? "text-[#312e81]"
                                          : "text-[#0f172a]"
                                      }`}
                                    >
                                      {rule.category}
                                    </span>
                                    <span className="font-mono text-[12.5px] font-semibold tabular-nums text-[#334155]">
                                      Up to {activePolicy.currency}{" "}
                                      {rule.maxAmount.toFixed(2)}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-[11.5px] text-[#64748b]">
                                    {formatReceiptThreshold(
                                      activePolicy.currency,
                                      rule.receiptRequiredAbove
                                    )}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {activePolicy.publishedUnsupportedClauses.length >
                          0 && (
                          <div>
                            <p className="mb-2 text-[12px] font-semibold text-[#475569]">
                              Manual-review clauses
                            </p>
                            <div className="space-y-2">
                              {activePolicy.publishedUnsupportedClauses.map(
                                (clause) => (
                                  <div
                                    key={clause.id}
                                    className="rounded-xl border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2.5"
                                  >
                                    <p className="text-[12.5px] font-medium text-[#92400e]">
                                      {clause.title}
                                    </p>
                                    <p className="mt-0.5 text-[11.5px] text-[#a16207]">
                                      {clause.reason}
                                    </p>
                                  </div>
                                )
                              )}
                            </div>
                          </div>
                        )}

                        <div className="flex items-start gap-2 rounded-xl bg-[#f8f8f5] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#64748b]">
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4338ca]" />
                          <span>
                            Submit the form on the left to run an official
                            deterministic check against this published version.
                          </span>
                        </div>
                      </div>
                    )}
                  </motion.section>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
