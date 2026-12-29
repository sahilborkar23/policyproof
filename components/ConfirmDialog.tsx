"use client";

import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Loader2, X } from "lucide-react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  loading?: boolean;
  details?: React.ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "primary",
  loading = false,
  details,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !loading) {
        onCancel();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, loading, onCancel]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => !loading && onCancel()}
            className="fixed inset-0 bg-[#07090f]/45 backdrop-blur-[3px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#e5e5e0] bg-white p-6 shadow-[0_24px_60px_rgba(7,9,15,0.22)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                    tone === "danger"
                      ? "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"
                      : "border-[#c7d2fe] bg-[#eef2ff] text-[#3730a3]"
                  }`}
                >
                  {tone === "danger" ? (
                    <AlertTriangle className="h-4.5 w-4.5" />
                  ) : (
                    <CheckCircle2 className="h-4.5 w-4.5" />
                  )}
                </div>
                <div>
                  <h2
                    id="confirm-dialog-title"
                    className="font-display text-[16.5px] font-semibold tracking-[-0.015em] text-[#0f172a]"
                  >
                    {title}
                  </h2>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-[#475569]">
                    {description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !loading && onCancel()}
                aria-label="Close dialog"
                className="rounded-md p-1 text-[#94a3b8] transition hover:bg-[#f2f2ed] hover:text-[#475569]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {details && <div className="mt-4">{details}</div>}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                disabled={loading}
                className="pp-btn-secondary"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={loading}
                className={
                  tone === "danger"
                    ? "inline-flex items-center justify-center gap-2 rounded-lg bg-[#b91c1c] px-3.5 py-2 text-[14px] font-medium text-white transition hover:bg-[#991b1b] disabled:opacity-55 cursor-pointer"
                    : "pp-btn-primary"
                }
              >
                {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
