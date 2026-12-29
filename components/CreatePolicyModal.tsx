"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Loader2, Plus, X } from "lucide-react";
import type { PolicyRecord } from "@/lib/policy-store";

interface CreatePolicyModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (policy: PolicyRecord) => void;
}

const CURRENCIES = ["USD", "EUR", "GBP", "SGD", "INR"];

export function CreatePolicyModal({
  open,
  onClose,
  onCreated,
}: CreatePolicyModalProps) {
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("Volopay Demo Co");
  const [currency, setCurrency] = useState("USD");
  const [includeStarterRules, setIncludeStarterRules] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !loading) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, loading, onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedCompany = companyName.trim() || "Acme Corp";
    if (!trimmedName) {
      setError("Policy name is required.");
      return;
    }

    const rules = includeStarterRules
      ? [
          {
            id: "rule-meals",
            category: "Meals",
            maxAmount: 75,
            receiptRequiredAbove: 25,
            notes: "Daily meal allowance",
          },
          {
            id: "rule-transit",
            category: "Local Transit",
            maxAmount: 50,
            receiptRequiredAbove: null,
            notes: "Rideshare and metro trips",
          },
        ]
      : [
          {
            id: "rule-general",
            category: "General",
            maxAmount: 100,
            receiptRequiredAbove: 25,
            notes: "",
          },
        ];

    const unsupportedClauses = includeStarterRules
      ? [
          {
            id: "clause-alcohol",
            title: "Alcohol & Client Entertainment",
            triggerKeywords: ["alcohol", "wine", "beer", "bar"],
            reason: "Requires VP/Finance approval before reimbursement.",
          },
        ]
      : [];

    const testClaims = includeStarterRules
      ? [
          {
            id: "tc-meal-ok",
            label: "Meals at receipt threshold (no receipt)",
            category: "Meals",
            amount: 25,
            currency,
            hasReceipt: false,
            merchant: "Cafe",
            description: "Team lunch",
            expectedDecision: "APPROVED" as const,
          },
          {
            id: "tc-meal-missing-receipt",
            label: "Meals over threshold without receipt",
            category: "Meals",
            amount: 25.01,
            currency,
            hasReceipt: false,
            merchant: "Cafe",
            description: "Team lunch",
            expectedDecision: "REJECTED" as const,
          },
          {
            id: "tc-alcohol-review",
            label: "Client dinner with wine",
            category: "Meals",
            amount: 45,
            currency,
            hasReceipt: true,
            merchant: "Bistro",
            description: "Client dinner with wine",
            expectedDecision: "NEEDS_FINANCE_REVIEW" as const,
          },
        ]
      : [];

    setLoading(true);
    try {
      const res = await fetch("/api/finance/policies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          companyName: trimmedCompany,
          currency,
          rules,
          unsupportedClauses,
          testClaims,
        }),
      });

      const data = (await res.json()) as {
        policy?: PolicyRecord;
        error?: string;
      };

      if (!res.ok || !data.policy) {
        setError(data.error ?? "Failed to create policy.");
        setLoading(false);
        return;
      }

      setName("");
      setLoading(false);
      onCreated(data.policy);
    } catch {
      setError("Network error while creating policy. Please try again.");
      setLoading(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-policy-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => !loading && onClose()}
            className="fixed inset-0 bg-[#0f172a]/30 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-lg rounded-2xl border border-[#e6e6e1] bg-white p-6 shadow-[0_20px_50px_rgba(15,23,42,0.14)]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#f1f1ed] pb-4">
              <div>
                <h2
                  id="create-policy-title"
                  className="text-[17px] font-semibold tracking-[-0.015em] text-[#0f172a]"
                >
                  Create new expense policy
                </h2>
                <p className="mt-1 text-[13px] text-[#64748b]">
                  Starts as an isolated draft. Employees cannot see it until you
                  publish.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !loading && onClose()}
                aria-label="Close modal"
                className="rounded-md p-1 text-[#94a3b8] transition hover:bg-[#f4f4f1] hover:text-[#475569]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="policy-name-input"
                  className="mb-1.5 block text-[13px] font-medium text-[#334155]"
                >
                  Policy name
                </label>
                <input
                  id="policy-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. Q1 2027 Travel & Meals Policy"
                  className="pp-input"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="company-name-input"
                    className="mb-1.5 block text-[13px] font-medium text-[#334155]"
                  >
                    Company name
                  </label>
                  <input
                    id="company-name-input"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Acme Corp"
                    className="pp-input"
                  />
                </div>
                <div>
                  <label
                    htmlFor="policy-currency-select"
                    className="mb-1.5 block text-[13px] font-medium text-[#334155]"
                  >
                    Currency
                  </label>
                  <select
                    id="policy-currency-select"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="pp-input"
                  >
                    {CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#e6e6e1] bg-[#fafaf9] p-3.5 transition hover:border-[#d4d4ce]">
                <input
                  type="checkbox"
                  checked={includeStarterRules}
                  onChange={(e) => setIncludeStarterRules(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#cbd5e1] text-[#3730a3] focus:ring-[#3730a3]"
                />
                <div>
                  <span className="block text-[13px] font-medium text-[#0f172a]">
                    Include starter rules & boundary tests
                  </span>
                  <span className="block text-[12px] text-[#64748b]">
                    Pre-fills Meals, Local Transit, an Alcohol review clause, and
                    3 passing boundary test claims you can customize immediately.
                  </span>
                </div>
              </label>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2.5 text-[13px] text-[#b91c1c]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="pp-btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="pp-btn-primary">
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating…
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Create draft
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
