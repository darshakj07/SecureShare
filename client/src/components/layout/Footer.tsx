import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';

export const Footer: React.FC = () => (
  <footer className="mt-24 border-t border-slate-200/90 bg-white/80 backdrop-blur-md dark:border-white/[0.07] dark:bg-[#080B14]/80">
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-10 md:grid-cols-12">
        <div className="md:col-span-6">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 text-white">
              <Lock className="h-4 w-4" />
            </div>
            <span className="font-display text-base font-bold text-slate-950 dark:text-white">
              SecureShare
            </span>
          </Link>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Share Anything. Reveal Nothing. Browser-native AES-256-GCM encryption paired with
            private signed storage and zero-key infrastructure.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Web Crypto API &bull; Private Supabase Storage</span>
          </div>
        </div>

        <div className="md:col-span-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-900 dark:text-slate-200">
            Product
          </h3>
          <ul className="mt-3.5 space-y-2.5 text-sm">
            <li>
              <Link
                to="/upload"
                className="text-slate-600 transition-colors hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
              >
                Upload &amp; Encrypt
              </Link>
            </li>
            <li>
              <Link
                to="/security"
                className="text-slate-600 transition-colors hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
              >
                Security Architecture
              </Link>
            </li>
            <li>
              <a
                href="/#how-it-works"
                className="text-slate-600 transition-colors hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
              >
                How It Works
              </a>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-900 dark:text-slate-200">
            Legal &amp; Trust
          </h3>
          <ul className="mt-3.5 space-y-2.5 text-sm">
            <li>
              <Link
                to="/privacy"
                className="text-slate-600 transition-colors hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
              >
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link
                to="/terms"
                className="text-slate-600 transition-colors hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
              >
                Terms of Service
              </Link>
            </li>
            <li>
              <Link
                to="/security"
                className="text-slate-600 transition-colors hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
              >
                Threat Model
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200/80 pt-6 text-xs text-slate-500 dark:border-white/[0.07] sm:flex-row">
        <p>&copy; {new Date().getFullYear()} SecureShare. Built for verifiable privacy.</p>
        <p>Keys never leave your browser. Lost keys cannot be recovered.</p>
      </div>
    </div>
  </footer>
);
