import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Lock, Menu, Moon, ShieldCheck, Sun, Upload, X } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { Button } from '@/components/ui/Button';

export const Navbar: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#080B14]/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="group flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C8CFF]"
        >
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#5B6CFF] to-[#8B5CF6] text-white shadow-glow transition-transform duration-300 group-hover:scale-105 dark:from-[#7C8CFF] dark:to-[#A78BFA]">
            <Lock className="h-4 w-4" strokeWidth={2.4} />
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400 dark:border-[#080B14]" />
          </div>
          <div className="flex flex-col">
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
              SecureShare
            </span>
            <span className="hidden text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400 sm:block">
              Zero-Knowledge Vault
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `relative rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                isActive && !location.hash
                  ? 'text-slate-950 dark:text-white'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
              }`
            }
          >
            Home
          </NavLink>
          <a
            href="/#features"
            className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
          >
            Features
          </a>
          <a
            href="/#how-it-works"
            className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
          >
            How It Works
          </a>
          <NavLink
            to="/security"
            className={({ isActive }) =>
              `relative rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-slate-200/70 text-slate-950 dark:bg-white/[0.08] dark:text-white'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
              }`
            }
          >
            Security
          </NavLink>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 lg:flex">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>AES-256-GCM</span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.09]"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4 text-amber-300" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-indigo-600" />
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
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 dark:border-white/10 dark:text-slate-300 md:hidden"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden border-t border-slate-200/70 bg-white/95 px-4 pb-5 pt-3 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0D1220]/95 md:hidden"
          >
            <nav className="flex flex-col gap-1.5" aria-label="Mobile navigation">
              <NavLink
                to="/"
                end
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/5"
              >
                Home
              </NavLink>
              <a
                href="/#features"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/5"
              >
                Features
              </a>
              <a
                href="/#how-it-works"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/5"
              >
                How It Works
              </a>
              <NavLink
                to="/security"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/5"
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
    </header>
  );
};
