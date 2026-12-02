import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import { Cloud, FileText, KeyRound, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const CIPHER_SAMPLES = [
  'a9f4 3c8e 71b0 d24a',
  '8e21 f09c 44ab 9f12',
  'c73d 19a4 5e80 2b6c',
];

export const HeroIllustration: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const [stage, setStage] = useState<'plaintext' | 'encrypting' | 'sealed'>('plaintext');

  useEffect(() => {
    if (reducedMotion || !containerRef.current) {
      setStage('sealed');
      return;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ repeat: -1, repeatDelay: 1.0 });

      tl.call(() => setStage('plaintext'))
        .fromTo(
          '.hero-packet',
          { x: -10, opacity: 0, scale: 0.8 },
          { x: 0, opacity: 1, scale: 1, duration: 0.55, stagger: 0.1, ease: 'power2.out' }
        )
        .call(() => setStage('encrypting'))
        .to('.hero-beam', {
          strokeDashoffset: 0,
          duration: 1.0,
          ease: 'power2.inOut',
        })
        .to(
          '.hero-lock-ring',
          {
            rotate: 360,
            duration: 1.25,
            ease: 'power2.inOut',
            transformOrigin: 'center center',
          },
          '<'
        )
        .call(() => setStage('sealed'))
        .to('.hero-cipher-line', {
          opacity: 1,
          duration: 0.4,
          stagger: 0.08,
          ease: 'power2.out',
        })
        .to({}, { duration: 2.2 })
        .to('.hero-cipher-line', { opacity: 0.4, duration: 0.35 });
    }, containerRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <div
      ref={containerRef}
      className="relative mx-auto w-full max-w-xl select-none"
      aria-label="Interactive illustration showing browser-side AES-256-GCM encryption into private storage and recipient decryption"
    >
      <div className="pointer-events-none absolute -inset-4 rounded-3xl bg-gradient-to-tr from-[#7C8CFF]/25 via-[#A78BFA]/15 to-sky-400/20 blur-2xl" />

      <div className="glass-card-elevated glow-border relative overflow-hidden p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3.5 dark:border-white/[0.08]">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
            <span className="ml-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
              browser://aes-256-gcm
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
              stage === 'sealed'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                : stage === 'encrypting'
                  ? 'bg-[#7C8CFF]/20 text-[#5263F3] dark:text-[#A5B4FC]'
                  : 'bg-slate-200/70 text-slate-600 dark:bg-white/10 dark:text-slate-300'
            }`}
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
            {stage === 'plaintext'
              ? 'Local File Ready'
              : stage === 'encrypting'
                ? 'Encrypting Chunks...'
                : 'Sealed in Vault'}
          </span>
        </div>

        {/* Encryption pipeline */}
        <div className="mt-5 grid grid-cols-1 items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
          <motion.div
            whileHover={{ y: -2 }}
            className="rounded-xl border border-slate-200/80 bg-slate-50/90 p-3.5 dark:border-white/[0.08] dark:bg-[#0D1220]/90"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#7C8CFF]/15 text-[#7C8CFF]">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                  contract-final.pdf
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  12.4 MB &bull; Plaintext
                </p>
              </div>
            </div>
            <div className="mt-3 space-y-1.5">
              <div className="hero-packet h-1.5 w-full rounded-full bg-slate-300/90 dark:bg-slate-700" />
              <div className="hero-packet h-1.5 w-4/5 rounded-full bg-slate-300/70 dark:bg-slate-700/80" />
              <div className="hero-packet h-1.5 w-3/5 rounded-full bg-slate-300/60 dark:bg-slate-700/60" />
            </div>
            <p className="mt-2.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
              Never leaves device unencrypted
            </p>
          </motion.div>

          <div className="relative flex flex-col items-center justify-center py-1">
            <svg
              className="hidden h-10 w-20 sm:block"
              viewBox="0 0 80 40"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M2 20 H78"
                stroke="rgba(124,140,255,0.22)"
                strokeWidth="2"
                strokeDasharray="4 4"
              />
              <path
                className="hero-beam"
                d="M2 20 H78"
                stroke="url(#secureshare-beam)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray="80"
                strokeDashoffset="80"
              />
              <defs>
                <linearGradient id="secureshare-beam" x1="0" y1="0" x2="80" y2="0">
                  <stop offset="0%" stopColor="#7C8CFF" />
                  <stop offset="100%" stopColor="#A78BFA" />
                </linearGradient>
              </defs>
            </svg>
            <div className="relative sm:-mt-9 flex h-13 w-13 h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7C8CFF] to-[#A78BFA] text-white shadow-glow">
              <div className="hero-lock-ring absolute -inset-1.5 rounded-2xl border border-dashed border-[#7C8CFF]/60" />
              <Lock className="h-5 w-5" />
            </div>
            <span className="mt-2 font-mono text-[10px] font-medium text-[#7C8CFF]">
              AES-256-GCM
            </span>
          </div>

          <motion.div
            whileHover={{ y: -2 }}
            className="rounded-xl border border-indigo-200/90 bg-indigo-50/75 p-3.5 text-slate-900 dark:border-[#7C8CFF]/30 dark:bg-[#0D1220] dark:text-slate-100"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cloud className="h-4 w-4 text-violet-600 dark:text-[#A78BFA]" />
                <span className="text-xs font-semibold">Private Storage</span>
              </div>
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-2.5 space-y-1 font-mono text-[10px] text-indigo-700 dark:text-[#A5B4FC]">
              {CIPHER_SAMPLES.map((line, i) => (
                <div
                  key={i}
                  className="hero-cipher-line truncate rounded border border-indigo-200/70 bg-white/90 px-2 py-0.5 opacity-90 dark:border-transparent dark:bg-white/[0.04]"
                >
                  {line}
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10px] text-slate-600 dark:text-slate-400">
              Bucket: encrypted-files &bull; Private
            </p>
          </motion.div>
        </div>

        {/* Split credential & recipient bar */}
        <div className="mt-5 grid gap-2.5 rounded-xl border border-slate-200/80 bg-slate-100/70 p-3 dark:border-white/[0.07] dark:bg-white/[0.03] sm:grid-cols-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-500 dark:text-sky-400">
              <ShieldCheck className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                Sharing URL
              </p>
              <p className="truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                /share/9f4c...
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#A78BFA]/15 text-[#A78BFA]">
              <KeyRound className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                Secret Key
              </p>
              <p className="truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                SSK1.8xK9...
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500 dark:text-emerald-400">
              <UserCheck className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                Recipient
              </p>
              <p className="truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                Local decrypt
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
