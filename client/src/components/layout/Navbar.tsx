import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Lock, Menu, Moon, Sun, Upload, X } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { Button } from '@/components/ui/Button';

export const Navbar: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6">
      <div className="mx-auto max-w-6xl rounded-2xl border border-slate-200/90 bg-white/85 px-4 shadow-[0_8px_30px_-14px_rgba(15,23,42,0.12)] backdrop-blur-xl transition-colors duration-300 dark:border-white/[0.09] dark:bg-[#0C101C]/80 dark:shadow-[0_12px_36px_-16px_rgba(0,0,0,0.75)] sm:px-5">
        <div className="flex h-14 items-center justify-between gap-2 sm:h-[60px]">
          {/* Brand */}
          <Link
            to="/"
            className="group flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 text-white shadow-glow transition-transform duration-300 group-hover:scale-105">
              <Lock className="h-4 w-4" strokeWidth={2.5} />
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400 dark:border-[#0C101C]" />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-base font-bold tracking-tight text-slate-950 dark:text-white">
                SecureShare
              </span>
              <span className="hidden text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 sm:block">
                E2EE Vault
              </span>
            </div>
          </Link>

          {/* Center Pill Nav */}
          <nav
            className="hidden items-center gap-1 rounded-xl border border-slate-200/70 bg-slate-100/70 p-1 dark:border-white/[0.06] dark:bg-white/[0.03] md:flex"
            aria-label="Primary navigation"
          >
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  isActive && !location.hash
                    ? 'bg-white text-slate-950 shadow-sm dark:bg-white/[0.1] dark:text-white'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                }`
              }
            >
              Home
            </NavLink>
            <a
              href="/#features"
              className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
            >
              Features
            </a>
            <a
              href="/#how-it-works"
              className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
            >
              How It Works
            </a>
            <NavLink
              to="/security"
              className={({ isActive }) =>
                `rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-white text-slate-950 shadow-sm dark:bg-white/[0.1] dark:text-white'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                }`
              }
            >
              Security
            </NavLink>
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {/* Segmented Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100/80 px-2.5 text-xs font-semibold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-200/70 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200 dark:hover:bg-white/[0.1]"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-indigo-600" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            <Link to="/upload" className="hidden sm:block">
              <Button size="sm" leftIcon={<Upload className="h-3.5 w-3.5" />}>
                Upload File
              </Button>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200 md:hidden"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden border-t border-slate-200/80 dark:border-white/[0.08] md:hidden"
            >
              <nav className="flex flex-col gap-1 py-3" aria-label="Mobile navigation">
                <NavLink
                  to="/"
                  end
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                >
                  Home
                </NavLink>
                <a
                  href="/#features"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                >
                  Features
                </a>
                <a
                  href="/#how-it-works"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                >
                  How It Works
                </a>
                <NavLink
                  to="/security"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                >
                  Security
                </NavLink>
                <Link to="/upload" onClick={() => setMobileOpen(false)} className="mt-2">
                  <Button className="w-full" size="md" leftIcon={<Upload className="h-4 w-4" />}>
                    Upload a File
                  </Button>
                </Link>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
};
