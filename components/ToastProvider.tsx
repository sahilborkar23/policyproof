"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastContextValue {
  notify: (toast: Omit<ToastItem, "id">) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = nextId.current++;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const Icon =
              toast.tone === "success"
                ? CheckCircle2
                : toast.tone === "error"
                  ? AlertCircle
                  : Info;
            const accentClass =
              toast.tone === "success"
                ? "text-[#047857]"
                : toast.tone === "error"
                  ? "text-[#b91c1c]"
                  : "text-[#4338ca]";
            const barClass =
              toast.tone === "success"
                ? "bg-[#10b981]"
                : toast.tone === "error"
                  ? "bg-[#ef4444]"
                  : "bg-[#4f46e5]";

            return (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
                className="pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-xl border border-[#e5e5e0] bg-white p-3.5 pl-4 shadow-[0_12px_32px_rgba(7,9,15,0.12)]"
              >
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-0 top-0 w-1 ${barClass}`}
                />
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${accentClass}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-[#0f172a]">
                    {toast.title}
                  </p>
                  {toast.description && (
                    <p className="mt-0.5 text-[12px] leading-relaxed text-[#475569]">
                      {toast.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Dismiss notification"
                  className="rounded-md p-0.5 text-[#94a3b8] transition hover:bg-[#f2f2ed] hover:text-[#475569]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
