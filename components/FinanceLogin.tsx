"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { BrandMark } from "./BrandMark";

interface FinanceLoginProps {
  onSuccess: () => void;
}

export function FinanceLogin({ onSuccess }: FinanceLoginProps) {
  const [email, setEmail] = useState("finance@policyproof.local");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorNonce, setErrorNonce] = useState(0);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!password.trim()) {
      setError("Enter your finance workspace password to continue.");
      setErrorNonce((n) => n + 1);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/finance/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Invalid finance password. Please try again.");
        setErrorNonce((n) => n + 1);
        setLoading(false);
        return;
      }

      onSuccess();
    } catch {
      setError("Unable to reach the authentication server. Please try again.");
      setErrorNonce((n) => n + 1);
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#07090f] text-white">
      {/* Obsidian architectural backdrop */}
      <div
        aria-hidden="true"
        className="pp-grid-dark pointer-events-none absolute inset-0 opacity-75"
      />
      <div
        aria-hidden="true"
        className="pp-horizon-glow pointer-events-none absolute left-1/2 top-[-160px] h-[440px] w-[820px] rounded-full"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(79,70,229,0.3) 0%, rgba(55,48,163,0.1) 50%, transparent 74%)",
        }}
      />

      <header className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10">
        <Link href="/">
          <BrandMark subtitle="Finance Console" variant="dark" />
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="hidden items-center gap-1.5 text-[13px] font-medium text-slate-400 transition hover:text-white sm:inline-flex"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Public site
          </Link>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1 text-[12px] font-medium text-indigo-200 backdrop-blur-md">
            <Lock className="h-3 w-3 text-indigo-400" />
            Protected session
          </div>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10">
        <motion.div
          key={errorNonce > 0 ? `shake-${errorNonce}` : "login-card"}
          initial={errorNonce > 0 ? { x: 0 } : { opacity: 0, y: 16 }}
          animate={
            errorNonce > 0
              ? { x: [0, -6, 6, -4, 3, 0] }
              : { opacity: 1, y: 0 }
          }
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[430px]"
        >
          <div className="rounded-2xl border border-white/15 bg-white p-7 text-[#0f172a] shadow-[0_24px_70px_rgba(0,0,0,0.55)] sm:p-8">
            <div className="mb-6">
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#c7d2fe] bg-[#eef2ff] text-[#3730a3]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h1 className="font-display text-[23px] font-bold tracking-[-0.025em] text-[#0f172a]">
                Sign in to Finance Console
              </h1>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#64748b]">
                Manage draft policies, run deterministic boundary tests, and
                publish approved rules for employees.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="finance-email"
                  className="mb-1.5 block text-[13px] font-medium text-[#334155]"
                >
                  Workspace email
                </label>
                <input
                  id="finance-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pp-input"
                  placeholder="finance@company.com"
                />
              </div>

              <div>
                <label
                  htmlFor="finance-password"
                  className="mb-1.5 block text-[13px] font-medium text-[#334155]"
                >
                  Finance admin password
                </label>
                <div className="relative">
                  <input
                    id="finance-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    className="pp-input pr-10"
                    placeholder="Enter workspace password"
                    autoFocus
                    aria-invalid={Boolean(error)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#94a3b8] transition hover:bg-[#f2f2ed] hover:text-[#475569]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start gap-2 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2.5 text-[13px] text-[#b91c1c]"
                  role="alert"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </motion.div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="pp-btn-primary mt-2 w-full py-2.5"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Verifying session…
                  </>
                ) : (
                  <>
                    Continue to dashboard
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 border-t border-[#f1f1ed] pt-4 text-[12px] leading-relaxed text-[#64748b]">
              Sessions use a signed{" "}
              <code className="font-mono text-[11px] text-[#334155]">
                HttpOnly
              </code>{" "}
              cookie and expire automatically after 24 hours. Every Finance
              write is verified server-side.
            </div>
          </div>
        </motion.div>
      </main>

      <footer className="relative z-10 px-6 py-4 text-center font-mono text-[11.5px] text-slate-500">
        PolicyProof · Deterministic expense policy engine
      </footer>
    </div>
  );
}
