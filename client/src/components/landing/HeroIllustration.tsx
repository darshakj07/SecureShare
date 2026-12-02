import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  FileCheck2,
  FileText,
  KeyRound,
  Lock,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const CHUNKS = [
  { id: 'CHK-00', iv: '9f4a…0000', tag: 'a7c3…e19b' },
  { id: 'CHK-01', iv: '9f4a…0001', tag: '4b82…09f4' },
  { id: 'CHK-02', iv: '9f4a…0002', tag: 'd10e…77c2' },
];

export const HeroIllustration: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const [mode, setMode] = useState<'encrypt' | 'decrypt'>('encrypt');
  const [activeChunk, setActiveChunk] = useState(0);

  useEffect(() => {
    if (reducedMotion || !containerRef.current) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.6 });
      tl.call(() => setActiveChunk(0))
        .to('.stage-pulse', { opacity: 1, scale: 1.04, duration: 0.5, ease: 'power2.out' })
        .call(() => setActiveChunk(1))
        .to('.stage-pulse', { opacity: 0.85, scale: 1, duration: 0.55 })
        .call(() => setActiveChunk(2))
        .to('.stage-pulse', { opacity: 1, scale: 1.03, duration: 0.55 })
        .to({}, { duration: 1.4 });
    }, containerRef);

    return () => ctx.revert();
  }, [reducedMotion, mode]);

  const isEncrypt = mode === 'encrypt';

  return (
    <div
      ref={containerRef}
      className="relative mx-auto w-full max-w-5xl select-none"
      aria-label="Interactive cryptographic stage demonstrating browser-side encryption and recipient decryption"
    >
      <div className="pointer-events-none absolute -inset-3 rounded-[30px] bg-gradient-to-r from-indigo-500/20 via-violet-500/15 to-cyan-400/20 blur-2xl dark:from-indigo-500/25 dark:via-violet-500/20 dark:to-cyan-400/20" />

      <div className="glass-card-elevated glow-border relative overflow-hidden">
        {/* Window Header + Interactive Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50/80 px-4 py-3 dark:border-white/[0.08] dark:bg-white/[0.02] sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400/90" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/90" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/90" />
            </div>
            <span className="hidden font-mono text-[11px] text-slate-500 dark:text-slate-400 sm:inline">
              {isEncrypt
                ? 'webcrypto://sender-vault/encrypt'
                : 'webcrypto://recipient-vault/verify-decrypt'}
            </span>
          </div>

          <div
            className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-[#06080F]"
            role="tablist"
            aria-label="Preview cryptographic direction"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isEncrypt}
              onClick={() => setMode('encrypt')}
              className={`rounded-lg px-3 py-1 text-[11px] font-semibold transition-all ${
                isEncrypt
                  ? 'bg-indigo-600 text-white shadow-sm dark:bg-indigo-500'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Sender Encrypt
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isEncrypt}
              onClick={() => setMode('decrypt')}
              className={`rounded-lg px-3 py-1 text-[11px] font-semibold transition-all ${
                !isEncrypt
                  ? 'bg-emerald-600 text-white shadow-sm dark:bg-emerald-500'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Recipient Decrypt
            </button>
          </div>
        </div>

        {/* 3-Column Cryptographic Pipeline */}
        <div className="grid gap-4 p-5 sm:p-7 lg:grid-cols-12 lg:items-center">
          {/* Column 1: Source */}
          <div className="surface-muted p-4 lg:col-span-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isEncrypt ? '01 · Local Device' : '01 · Private Storage'}
              </span>
              <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
                {isEncrypt ? 'Plaintext' : 'Ciphertext'}
              </span>
            </div>

            <div className="mt-3.5 flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                {isEncrypt ? <FileText className="h-5 w-5" /> : <Cloud className="h-5 w-5" />}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {isEncrypt ? 'q4-merger-brief.pdf' : 'shares/8f2a…c91e.ssenc'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isEncrypt ? '14.2 MB · Never uploaded raw' : 'Signed URL · 120s TTL'}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-1.5 rounded-xl border border-slate-200/70 bg-white p-3 font-mono text-[11px] dark:border-white/[0.06] dark:bg-[#06080F]">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Filename</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {isEncrypt ? 'Encrypted in browser' : 'Locked until key'}
                </span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Key Location</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  Browser RAM only
                </span>
              </div>
            </div>
          </div>

          {/* Column 2: Web Crypto Engine Core */}
          <div className="flex flex-col items-center lg:col-span-4">
            <motion.div
              key={mode}
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.25 }}
              className="stage-pulse w-full rounded-2xl border border-indigo-200 bg-gradient-to-b from-indigo-50/90 to-white p-4 dark:border-indigo-400/25 dark:from-indigo-500/15 dark:to-[#0C101C]"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-glow ${
                      isEncrypt
                        ? 'bg-gradient-to-br from-indigo-600 to-violet-600'
                        : 'bg-gradient-to-br from-emerald-600 to-teal-500'
                    }`}
                  >
                    {isEncrypt ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                  </div>
                  <div>
                    <p className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                      AES-256-GCM
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {isEncrypt ? 'Sealing authenticated chunks' : 'Verifying GCM auth tags'}
                    </p>
                  </div>
                </div>
                <ArrowRight className="hidden h-4 w-4 text-indigo-500 lg:block" />
              </div>

              <div className="mt-3.5 space-y-1.5">
                {CHUNKS.map((chunk, idx) => {
                  const isActive = idx === activeChunk;
                  return (
                    <div
                      key={chunk.id}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 font-mono text-[10px] transition-all ${
                        isActive
                          ? 'border-indigo-400/70 bg-indigo-500/10 text-indigo-800 dark:border-indigo-400/50 dark:bg-indigo-400/15 dark:text-indigo-200'
                          : 'border-slate-200/80 bg-white/80 text-slate-500 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-slate-400'
                      }`}
                    >
                      <span className="font-semibold">{chunk.id}</span>
                      <span>IV {chunk.iv}</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        TAG {chunk.tag}
                      </span>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>

          {/* Column 3: Output */}
          <div className="surface-muted p-4 lg:col-span-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isEncrypt ? '03 · Split Handoff' : '03 · Verified Output'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                {isEncrypt ? 'Zero Plaintext' : 'Bit-Exact'}
              </span>
            </div>

            {isEncrypt ? (
              <div className="mt-3.5 space-y-2.5">
                <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-white/[0.08] dark:bg-[#06080F]">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-900 dark:text-white">
                      Channel A · Sharing URL
                    </p>
                    <p className="truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      /share/9f4c…7a2e (SHA-256 hashed)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-xl border border-violet-200 bg-violet-50/70 p-2.5 dark:border-violet-400/25 dark:bg-violet-500/10">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-300">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-900 dark:text-white">
                      Channel B · Secret Key
                    </p>
                    <p className="truncate font-mono text-[10px] text-violet-700 dark:text-violet-300">
                      SSK1.8xK9… (Shown once)
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-3.5 space-y-2.5">
                <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-500/25 dark:bg-emerald-500/10">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <FileCheck2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      q4-merger-brief.pdf
                    </p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-300">
                      All GCM tags verified · Ready to save
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Any single-bit modification or wrong key aborts decryption immediately.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
