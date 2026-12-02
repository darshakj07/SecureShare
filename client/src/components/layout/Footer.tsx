import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, Shield } from 'lucide-react';

export const Footer: React.FC = () => (
  <footer className="mt-20 border-t border-slate-200/80 bg-white/80 backdrop-blur-sm dark:border-white/[0.07] dark:bg-[#080B14]/60">
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-10 md:grid-cols-4">
        <div className="md:col-span-2">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C8CFF] to-[#A78BFA] text-white">
              <Lock className="h-4 w-4" />
            </div>
            <span className="font-display text-base font-bold text-slate-900 dark:text-white">
              SecureShare
            </span>
          </Link>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Share Anything. Reveal Nothing. Documents are encrypted locally inside your browser
            using authenticated AES-256-GCM before a single byte reaches private cloud storage.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100/80 px-3 py-1.5 text-xs text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
            <Shield className="h-3.5 w-3.5 shrink-0 text-[#7C8CFF]" />
            <span>Web Crypto API &bull; Chunked AES-256-GCM &bull; Private Supabase Storage</span>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-200">
            Platform
          </h3>
          <ul className="mt-3 space-y-2.5 text-sm">
            <li>
              <Link
                to="/upload"
                className="text-slate-600 transition-colors hover:text-[#7C8CFF] dark:text-slate-400 dark:hover:text-[#7C8CFF]"
              >
                Upload &amp; Encrypt
              </Link>
            </li>
            <li>
              <Link
                to="/security"
                className="text-slate-600 transition-colors hover:text-[#7C8CFF] dark:text-slate-400 dark:hover:text-[#7C8CFF]"
              >
                Security Architecture
              </Link>
            </li>
            <li>
              <a
                href="/#how-it-works"
                className="text-slate-600 transition-colors hover:text-[#7C8CFF] dark:text-slate-400 dark:hover:text-[#7C8CFF]"
              >
                How It Works
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-200">
            Trust &amp; Legal
          </h3>
          <ul className="mt-3 space-y-2.5 text-sm">
            <li>
              <Link
                to="/privacy"
                className="text-slate-600 transition-colors hover:text-[#7C8CFF] dark:text-slate-400 dark:hover:text-[#7C8CFF]"
              >
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link
                to="/terms"
                className="text-slate-600 transition-colors hover:text-[#7C8CFF] dark:text-slate-400 dark:hover:text-[#7C8CFF]"
              >
                Terms of Service
              </Link>
            </li>
            <li>
              <Link
                to="/security"
                className="text-slate-600 transition-colors hover:text-[#7C8CFF] dark:text-slate-400 dark:hover:text-[#7C8CFF]"
              >
                Threat Model &amp; Limits
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200/70 pt-6 text-xs text-slate-500 dark:border-white/[0.07] sm:flex-row">
        <p>&copy; {new Date().getFullYear()} SecureShare. Built for verifiable privacy.</p>
        <p>Keys never touch our servers. Losing a key makes recovery impossible.</p>
      </div>
    </div>
  </footer>
);
