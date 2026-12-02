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
      'Select any document. Your browser generates a unique 256-bit AES-GCM key and random 8-byte nonce prefix, sealing both contents and metadata before upload.',
    icon: Cpu,
  },
  {
    step: '02',
    title: 'Split Link & Secret Key',
    description:
      'Authenticated ciphertext uploads via signed URL to private Supabase Storage. You receive a unique sharing link and a separate secret key to send over different channels.',
    icon: KeyRound,
  },
  {
    step: '03',
    title: 'Verify & Decrypt on Device',
    description:
      'Your recipient opens the URL, enters the secret key locally, verifies every AES-GCM authentication tag, and saves the original document without server decryption.',
    icon: ShieldCheck,
  },
];

const FEATURES = [
  {
    title: 'Chunked AES-256-GCM',
    description:
      'Files are encrypted in authenticated chunks with deterministic 96-bit IVs and AAD binding file ID, format version, and chunk index.',
    icon: Layers,
  },
  {
    title: 'Encrypted File Metadata',
    description:
      'Original filenames and MIME types are encrypted inside your browser before touching the API — PostgreSQL never sees plaintext filenames.',
    icon: EyeOff,
  },
  {
    title: 'Atomic Download Limits',
    description:
      'Enforce 1-time burn-after-reading or fixed download quotas atomically in PostgreSQL so concurrent requests can never bypass limits.',
    icon: FileKey2,
  },
  {
    title: 'Active Expiration & Cleanup',
    description:
      'Pick 1 hour, 24 hours, 7 days, or 30 days. Expiration is enforced on every request and expired encrypted blobs are purged automatically.',
    icon: Clock,
  },
  {
    title: 'SHA-256 Hashed Tokens',
    description:
      'Sharing links use 256-bit CSPRNG tokens. Only their SHA-256 hash is stored in PostgreSQL — never the raw URL token.',
    icon: Database,
  },
  {
    title: 'Private Signed Storage',
    description:
      'No public buckets ever. Backend endpoints issue short-lived signed upload and download URLs strictly for encrypted ciphertext.',
    icon: CloudOff,
  },
];

const WHY_ITEMS = [
  {
    title: 'Zero Registration Friction',
    body: 'Start sharing encrypted documents immediately without mandatory account sign-ups or third-party trackers.',
  },
  {
    title: 'Split-Channel Security',
    body: 'Separating the sharing URL from the decryption key protects your files even if an email inbox or chat log is exposed.',
  },
  {
    title: 'Honest Threat Transparency',
    body: 'We document exactly what client-side encryption protects and what network-level metadata remains observable.',
  },
];

const FAQS = [
  {
    q: 'Can SecureShare servers or administrators view my files?',
    a: 'No. Files, filenames, and MIME types are encrypted in your browser with the Web Crypto API before upload. Your secret key is never sent to our backend or stored in PostgreSQL.',
  },
  {
    q: 'What happens if I lose the secret encryption key?',
    a: 'The document cannot be recovered. Because the key is displayed once and never persisted on our servers, nobody can decrypt your file without it.',
  },
  {
    q: 'Why must I send the URL and secret key separately?',
    a: 'Sharing the URL over email and the key over Signal, SMS, or voice prevents single-channel interception from exposing your file.',
  },
  {
    q: 'What happens if ciphertext is corrupted or tampered with?',
    a: 'Every chunk uses AES-256-GCM authenticated encryption with AAD binding. Even a single modified bit or reordered chunk fails authentication immediately and prevents saving corrupted output.',
  },
  {
    q: 'What metadata can the infrastructure still observe?',
    a: 'Client-side encryption protects file contents and filenames, but web servers and cloud storage can still observe encrypted blob size, upload/download timestamps, and IP addresses.',
  },
];

export const LandingPage: React.FC = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <PageTransition>
      {/* HERO */}
      <section className="relative pb-16 pt-10 sm:pb-24 sm:pt-16 lg:pt-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-10">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6"
            >
              <Badge variant="brand" className="mb-5">
                <Lock className="h-3 w-3" />
                <span>Share Anything. Reveal Nothing.</span>
              </Badge>

              <h1 className="font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-[3.35rem]">
                Your Files. Your Keys.{' '}
                <span className="gradient-text">Your Privacy.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
                Share documents securely with end-to-end encryption. Nobody can access your files
                without your secret key.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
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

              <div className="mt-9 grid grid-cols-3 gap-3 border-t border-slate-200/80 pt-6 dark:border-white/[0.08]">
                <div>
                  <p className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                    AES-256
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 sm:text-xs">
                    GCM Authenticated
                  </p>
                </div>
                <div>
                  <p className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                    0 Bytes
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 sm:text-xs">
                    Plaintext Stored
                  </p>
                </div>
                <div>
                  <p className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                    SHA-256
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 sm:text-xs">
                    Hashed URL Tokens
                  </p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6"
            >
              <HeroIllustration />
            </motion.div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="neutral">Three-Step Cryptographic Flow</Badge>
            <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
              How SecureShare Works
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 sm:text-base">
              Real browser-side encryption without installing software or creating accounts.
            </p>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.4, delay: idx * 0.08 }}
                  whileHover={{ y: -4 }}
                  className="glass-card p-6"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C8CFF]/20 to-[#A78BFA]/20 text-[#7C8CFF] ring-1 ring-[#7C8CFF]/25">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-400 dark:text-slate-500">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold text-slate-900 dark:text-white">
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

      {/* SECURITY ARCHITECTURE */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="glass-card-elevated glow-border overflow-hidden p-6 sm:p-10">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <Badge variant="success">
                  <Shield className="h-3 w-3" />
                  <span>Privacy-First Architecture</span>
                </Badge>
                <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
                  Engineered so the backend stays blind.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Our Express API authorizes short-lived signed URLs for Supabase Storage, enforces
                  atomic download quotas in PostgreSQL, and purges expired objects — without ever
                  receiving your plaintext files or decryption keys.
                </p>
                <div className="mt-6">
                  <Link to="/security">
                    <Button variant="secondary" rightIcon={<ArrowRight className="h-4 w-4" />}>
                      Read Security Architecture
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Stays Strictly on Your Device
                  </h3>
                  <ul className="mt-3 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    <li>&bull; Original unencrypted document bytes</li>
                    <li>&bull; 256-bit AES-GCM secret decryption key</li>
                    <li>&bull; Plaintext filename &amp; MIME type</li>
                    <li>&bull; Key checksum verification</li>
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-5 dark:border-white/10 dark:bg-white/[0.03]">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <Database className="h-4 w-4 shrink-0 text-[#7C8CFF]" />
                    Stored by Infrastructure
                  </h3>
                  <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                    <li>&bull; Encrypted ciphertext in private bucket</li>
                    <li>&bull; Encrypted metadata blob &amp; nonce prefix</li>
                    <li>&bull; SHA-256 digest of sharing token</li>
                    <li>&bull; Expiration timestamp &amp; download counter</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MAIN FEATURES */}
      <section id="features" className="scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="brand">Core Capabilities</Badge>
            <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
              Built for Real-World Security
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 sm:text-base">
              Standard Web Crypto primitives paired with hardened PostgreSQL and private cloud
              storage.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <motion.div
                  key={feat.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, delay: (idx % 3) * 0.06 }}
                  whileHover={{ y: -3 }}
                  className="glass-card p-6"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7C8CFF]/15 text-[#7C8CFF]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-white">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {feat.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* WHY SECURESHARE */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="neutral">
              <Sparkles className="h-3 w-3" />
              <span>Why SecureShare</span>
            </Badge>
            <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Practical Confidentiality Without Complexity
            </h2>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {WHY_ITEMS.map((item) => (
              <div key={item.title} className="glass-card p-6">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <Badge variant="neutral">Questions &amp; Answers</Badge>
            <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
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
                        isOpen ? 'rotate-180 text-[#7C8CFF]' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden"
                      >
                        <p className="border-t border-slate-200/70 px-5 pb-5 pt-3 text-sm leading-relaxed text-slate-600 dark:border-white/[0.07] dark:text-slate-400">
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

      {/* FINAL CTA */}
      <section className="pb-12 pt-6">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="glass-card-elevated glow-border p-7 text-center sm:p-12">
            <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white sm:text-3xl">
              Ready to share sensitive files without trusting the cloud?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-slate-600 dark:text-slate-400 sm:text-base">
              Encrypt your document in seconds right inside your browser.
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
