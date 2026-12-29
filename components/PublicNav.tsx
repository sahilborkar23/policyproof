"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Lock, Menu, X } from "lucide-react";
import { BrandMark } from "./BrandMark";

interface PublicNavProps {
  active?: "home" | "check";
  heroDark?: boolean;
}

export function PublicNav({ active = "home", heroDark = false }: PublicNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 24);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  const isDarkMode = heroDark;

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ${
        isDarkMode
          ? scrolled
            ? "border-b border-white/[0.12] bg-[#07090f]/92 shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-xl"
            : "border-b border-white/[0.08] bg-[#07090f]/80 backdrop-blur-xl"
          : "border-b border-[#e5e5e0] bg-[#f8f8f5]/90 shadow-[0_1px_12px_rgba(15,23,42,0.04)] backdrop-blur-xl"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 sm:px-8">
        <Link href="/" className="focus:outline-none">
          <BrandMark variant={isDarkMode ? "dark" : "light"} />
        </Link>

        {/* Desktop navigation */}
        <nav
          className="hidden items-center gap-7 md:flex"
          aria-label="Primary navigation"
        >
          <Link
            href="/"
            className={`text-[13.5px] font-medium transition-colors ${
              isDarkMode
                ? active === "home"
                  ? "text-white"
                  : "text-slate-300 hover:text-white"
                : active === "home"
                  ? "text-[#0f172a]"
                  : "text-[#64748b] hover:text-[#0f172a]"
            }`}
          >
            Home
          </Link>
          <Link
            href="/#playground"
            className={`text-[13.5px] font-medium transition-colors ${
              isDarkMode
                ? "text-slate-300 hover:text-white"
                : "text-[#64748b] hover:text-[#0f172a]"
            }`}
          >
            Live engine
          </Link>
          <Link
            href="/#how-it-works"
            className={`text-[13.5px] font-medium transition-colors ${
              isDarkMode
                ? "text-slate-300 hover:text-white"
                : "text-[#64748b] hover:text-[#0f172a]"
            }`}
          >
            How it works
          </Link>
          <Link
            href="/#outcomes"
            className={`text-[13.5px] font-medium transition-colors ${
              isDarkMode
                ? "text-slate-300 hover:text-white"
                : "text-[#64748b] hover:text-[#0f172a]"
            }`}
          >
            Decisions
          </Link>
        </nav>

        {/* Desktop actions */}
        <div className="hidden items-center gap-2.5 md:flex">
          <Link
            href="/finance"
            className={
              isDarkMode
                ? "pp-btn-dark-ghost py-1.5 text-[13px]"
                : "pp-btn-secondary py-1.5 text-[13px]"
            }
          >
            <Lock
              className={`h-3.5 w-3.5 ${
                isDarkMode ? "text-slate-300" : "text-[#64748b]"
              }`}
            />
            Finance login
          </Link>
          <Link
            href="/check"
            className={`pp-btn-primary py-1.5 text-[13px] ${
              active === "check" ? "ring-2 ring-[#c7d2fe]" : ""
            }`}
          >
            Check an expense
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          className={`rounded-lg border p-2 transition md:hidden ${
            isDarkMode
              ? "border-white/15 bg-white/[0.06] text-white hover:bg-white/10"
              : "border-[#e5e5e0] bg-white text-[#334155] hover:bg-[#f2f2ed]"
          }`}
        >
          {mobileOpen ? (
            <X className="h-4 w-4" />
          ) : (
            <Menu className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className={`overflow-hidden border-t md:hidden ${
              isDarkMode
                ? "border-white/10 bg-[#0b101d] text-white"
                : "border-[#e5e5e0] bg-white text-[#0f172a]"
            }`}
          >
            <div className="flex flex-col gap-1 px-5 py-4">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className={`rounded-lg px-3 py-2 text-[14px] font-medium ${
                  isDarkMode ? "hover:bg-white/10" : "hover:bg-[#f2f2ed]"
                }`}
              >
                Home
              </Link>
              <Link
                href="/#playground"
                onClick={() => setMobileOpen(false)}
                className={`rounded-lg px-3 py-2 text-[14px] font-medium ${
                  isDarkMode
                    ? "text-slate-300 hover:bg-white/10"
                    : "text-[#475569] hover:bg-[#f2f2ed]"
                }`}
              >
                Live engine
              </Link>
              <Link
                href="/#how-it-works"
                onClick={() => setMobileOpen(false)}
                className={`rounded-lg px-3 py-2 text-[14px] font-medium ${
                  isDarkMode
                    ? "text-slate-300 hover:bg-white/10"
                    : "text-[#475569] hover:bg-[#f2f2ed]"
                }`}
              >
                How it works
              </Link>
              <Link
                href="/#outcomes"
                onClick={() => setMobileOpen(false)}
                className={`rounded-lg px-3 py-2 text-[14px] font-medium ${
                  isDarkMode
                    ? "text-slate-300 hover:bg-white/10"
                    : "text-[#475569] hover:bg-[#f2f2ed]"
                }`}
              >
                Decisions
              </Link>
              <div
                className={`mt-3 flex flex-col gap-2 border-t pt-3 ${
                  isDarkMode ? "border-white/10" : "border-[#f1f1ed]"
                }`}
              >
                <Link
                  href="/check"
                  onClick={() => setMobileOpen(false)}
                  className="pp-btn-primary w-full"
                >
                  Check an expense
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/finance"
                  onClick={() => setMobileOpen(false)}
                  className={
                    isDarkMode
                      ? "pp-btn-dark-ghost w-full"
                      : "pp-btn-secondary w-full"
                  }
                >
                  <Lock className="h-3.5 w-3.5" />
                  Finance login
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
