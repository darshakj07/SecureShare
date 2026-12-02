import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  CloudOff,
  Cpu,
  Database,
  EyeOff,
  FileKey2,
  KeyRound,
  Layers,
  Lock,
  Shield,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { PageTransition } from '@/components/layout/PageTransition';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { HeroIllustration } from '@/components/landing/HeroIllustration';

const STEPS = [
  {
    step: '01',
    title: 'Encrypt Locally in Browser',
    description:
      'Your browser generates a unique 256-bit AES-GCM key and 8-byte nonce prefix, sealing document chunks and filename metadata locally.',
    icon: Cpu,
  },
  {
    step: '02',
    title: 'Split Link & Secret Key',
    description:
      'Ciphertext streams directly to private storage via signed URL. You receive a unique URL and a separate SSK1 secret key to send out-of-band.',
    icon: KeyRound,
  },
  {
    step: '03',
    title: 'Authenticate & Decrypt',
    description:
      'Your recipient enters the key locally. Their browser verifies every AES-GCM auth tag and AAD binding before saving the original file.',
    icon: ShieldCheck,
  },
];

const FAQS = [
  {
    q: 'Can SecureShare servers or administrators view my files?',
    a: 'No. Files, original filenames, and MIME types are encrypted inside your browser via the Web Crypto API before upload. Secret keys never reach our API or database.',
  },
  {
    q: 'What happens if I lose the secret encryption key?',
    a: 'The file cannot be recovered. Keys are displayed once in memory and never persisted in PostgreSQL, logs, or browser local storage.',
  },
  {
    q: 'Why are the URL and secret key kept separate?',
    a: 'Sending the link over email and the key over Signal, SMS, or voice ensures that compromising a single communication channel never exposes your document.',
  },
  {
    q: 'How does SecureShare catch corrupted or tampered downloads?',
    a: 'Every chunk is authenticated with AES-256-GCM plus AAD binding file ID, format version, chunk index, and total chunks. Flipping even a single bit aborts decryption.',
  },
  {
    q: 'What metadata can infrastructure still observe?',
    a: 'We are transparent about threat boundaries: while contents and filenames stay encrypted, web servers and storage can still observe encrypted blob sizes, timestamps, and IP addresses.',
  },
];

export const LandingPage: React.FC = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <PageTransition>
      {/* CENTERED EDITORIAL HERO + INTERACTIVE STAGE */}
      <section className="relative pb-16 pt-10 sm:pb-24 sm:pt-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto max-w-3xl text-center"
          >
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-200/90 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm dark:border-indigo-400/25 dark:bg-indigo-500/10 dark:text-indigo-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              <span>Share Anything. Reveal Nothing.</span>
            </div>

            <h1 className="font-display text-4xl font-bold leading-[1.04] tracking-[-0.035em] text-slate-950 dark:text-white sm:text-6xl">
              Your Files. Your Keys.{' '}
              <span className="gradient-text">Your Privacy.</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              Share documents securely with end-to-end encryption. Nobody can access your files
              without your secret key.
            </p>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/upload" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  className="w-full sm:w-auto"
                  leftIcon={<Upload className="h-4 w-4" />}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Upload a File
                </Button>
              </Link>
              <Link to="/security" className="w-full sm:w-auto">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  Explore Security
                </Button>
              </Link>
            </div>

            {/* Compact Telemetry Strip */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-indigo-500" />
                Browser AES-256-GCM
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                Zero Plaintext Uploaded
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Database className="h-3.5 w-3.5 text-cyan-500" />
                SHA-256 Hashed Tokens
              </span>
            </div>
          </motion.div>

          {/* Interactive Stage */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="mt-12 sm:mt-14"
          >
            <HeroIllustration />
          </motion.div>
        </div>
      </section>

      {/* BENTO FEATURE ARCHITECTURE */}
      <section id="features" className="scroll-mt-24 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-xl">
              <Badge variant="brand">Cryptographic Engineering</Badge>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-[-0.025em] text-slate-950 dark:text-white sm:text-4xl">
                Built like a security appliance, designed like modern software.
              </h2>
            </div>
            <p className="max-w-sm text-sm text-slate-600 dark:text-slate-400">
              No custom ciphers. Standard Web Crypto primitives paired with private storage and
              atomic PostgreSQL enforcement.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-12">
            {/* Large Bento Card 1 */}
            <div className="glass-card p-6 md:col-span-7">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-400">
                  <Layers className="h-5 w-5" />
                </div>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  CONTAINER v1
                </span>
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-slate-950 dark:text-white">
                Authenticated Chunked AES-256-GCM
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Files are sliced into 1 MiB chunks with deterministic 96-bit IVs and AAD binding
                file ID, version, and chunk index — blocking reordering, splicing, and truncation.
              </p>
              <div className="mt-5 grid grid-cols-3 gap-2">
                {['Chunk 0 · IV+Tag', 'Chunk 1 · IV+Tag', 'Chunk N · IV+Tag'].map((label) => (
                  <div
                    key={label}
                    className="rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-3 py-2 text-center font-mono text-[10px] font-semibold text-indigo-700 dark:border-indigo-400/20 dark:bg-indigo-500/10 dark:text-indigo-300"
                  >
                    {label}
                  </div>
                ))}
              </div>
            </div>

            {/* Bento Card 2 */}
            <div className="glass-card p-6 md:col-span-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300">
                <FileKey2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-slate-950 dark:text-white">
                Atomic Download Quotas
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Burn-after-reading (1 download) or fixed limits enforced atomically in PostgreSQL
                so concurrent requests never bypass quotas.
              </p>
              <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-white/[0.08] dark:bg-[#06080F]">
                <span className="text-slate-500 dark:text-slate-400">Quota Enforcement</span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  ATOMIC LOCK
                </span>
              </div>
            </div>

            {/* Bento Row 2: 4 balanced cards */}
            {[
              {
                icon: EyeOff,
                title: 'Encrypted Metadata',
                body: 'Original filenames and MIME types are encrypted client-side before touching our API.',
              },
              {
                icon: Database,
                title: 'Hashed URL Tokens',
                body: 'Only SHA-256 digests of 256-bit tokens live in PostgreSQL — never raw share links.',
              },
              {
                icon: CloudOff,
                title: 'Private Signed Vault',
                body: 'Zero public buckets. Short-lived signed URLs transfer only authenticated ciphertext.',
              },
              {
                icon: Clock,
                title: 'Active Expiration',
                body: 'Checked on every request from 1 hour to 30 days, with automatic storage purge.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="glass-card p-5 md:col-span-6 lg:col-span-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-indigo-600 dark:bg-white/[0.06] dark:text-indigo-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-3.5 font-display text-base font-bold text-slate-950 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS TIMELINE */}
      <section id="how-it-works" className="scroll-mt-24 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="neutral">Three-Step Flow</Badge>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-[-0.025em] text-slate-950 dark:text-white sm:text-4xl">
              How SecureShare Works
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 sm:text-base">
              Zero accounts, zero desktop installs — verifiable cryptography straight in your
              browser.
            </p>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, delay: idx * 0.08 }}
                  className="glass-card relative p-6"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-400 dark:text-slate-500">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-lg font-bold text-slate-950 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* TRUST BOUNDARY SPLIT */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="glass-card-elevated glow-border p-6 sm:p-10">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <Badge variant="success">
                  <Shield className="h-3 w-3" />
                  <span>Strict Trust Boundary</span>
                </Badge>
                <h2 className="mt-4 font-display text-2xl font-bold tracking-[-0.025em] text-slate-950 dark:text-white sm:text-3xl">
                  Why SecureShare keeps the backend blind.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Our API strictly orchestrates signed storage transfers, hashed token lookups, and
                  download counters — never touching plaintext documents or secret keys.
                </p>
                <div className="mt-6">
                  <Link to="/security">
                    <Button variant="secondary" rightIcon={<ArrowRight className="h-4 w-4" />}>
                      Inspect Full Threat Model
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-500/25 dark:bg-emerald-500/[0.07]">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Client Device Only
                  </h3>
                  <ul className="mt-3 space-y-2 text-xs text-emerald-950/80 dark:text-slate-300">
                    <li>&bull; Plaintext document bytes</li>
                    <li>&bull; 256-bit AES-GCM decryption key</li>
                    <li>&bull; Original filename &amp; MIME type</li>
                    <li>&bull; Key checksum verification</li>
                  </ul>
                </div>

                <div className="surface-muted p-5">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                    <Database className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    Cloud Infrastructure
                  </h3>
                  <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                    <li>&bull; Authenticated ciphertext container</li>
                    <li>&bull; Encrypted metadata &amp; nonce prefix</li>
                    <li>&bull; SHA-256 digest of share token</li>
                    <li>&bull; Expiration timestamp &amp; quota count</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <Badge variant="neutral">
              <Sparkles className="h-3 w-3" />
              <span>FAQ</span>
            </Badge>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-[-0.025em] text-slate-950 dark:text-white">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="mt-10 space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className="glass-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                    aria-expanded={isOpen}
                  >
                    <span className="text-sm font-semibold text-slate-900 dark:text-white sm:text-base">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-indigo-600 dark:text-indigo-400' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <p className="border-t border-slate-200/80 px-5 pb-5 pt-3 text-sm leading-relaxed text-slate-600 dark:border-white/[0.07] dark:text-slate-400">
                          {faq.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SIGNATURE CTA */}
      <section className="pb-12 pt-4">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="glass-card-elevated glow-border p-8 text-center sm:p-12">
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-slate-950 dark:text-white sm:text-3xl">
              Share sensitive documents with cryptographic certainty.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-slate-600 dark:text-slate-400 sm:text-base">
              Encrypt locally in seconds — no accounts, no plaintext servers.
            </p>
            <div className="mt-7 flex justify-center">
              <Link to="/upload">
                <Button size="lg" leftIcon={<Lock className="h-4 w-4" />}>
                  Encrypt &amp; Upload Now
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PageTransition>
  );
};
