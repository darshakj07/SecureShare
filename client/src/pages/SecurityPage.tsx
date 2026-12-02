import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Cpu,
  KeyRound,
  Lock,
  ShieldCheck,
  Timer,
  Upload,
} from 'lucide-react';
import { PageTransition } from '@/components/layout/PageTransition';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

const PILLARS = [
  {
    icon: Cpu,
    title: 'Client-Side Web Crypto Engine',
    body: 'All encryption and decryption executes natively inside your browser using window.crypto.subtle. Zero custom cryptographic primitives or server-side encryption routines are used.',
  },
  {
    icon: Lock,
    title: 'Chunked AES-256-GCM with AAD',
    body: 'Every file receives a fresh 256-bit key and an 8-byte random nonce prefix. Each chunk uses a unique 96-bit IV (prefix || 32-bit chunk index) and authenticates version, file ID, chunk index, and chunk count via AAD.',
  },
  {
    icon: KeyRound,
    title: 'Split Credentials & Checksummed Keys',
    body: 'Secret keys are encoded locally as SSK1.<base64url> with a 4-byte SHA-256 integrity checksum and displayed once. Keys are never transmitted to the API, placed in URLs, or stored in PostgreSQL.',
  },
  {
    icon: ShieldCheck,
    title: 'Hashed 256-Bit Sharing Tokens',
    body: 'Sharing URLs use 256-bit cryptographically random tokens. PostgreSQL stores only the SHA-256 hash alongside a separate hashed revocation token, preventing token enumeration and IDOR.',
  },
  {
    icon: Cloud,
    title: 'Private Supabase Storage Vault',
    body: 'Encrypted containers live inside the private encrypted-files bucket with no public URLs. Backend endpoints issue short-lived signed upload and download URLs after verifying database rules.',
  },
  {
    icon: Timer,
    title: 'Active Expiration & Atomic Quotas',
    body: 'Expiration timestamps and atomic PostgreSQL download counters are enforced on every request — never relying solely on background cleanup jobs.',
  },
];

export const SecurityPage: React.FC = () => (
  <PageTransition>
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <Badge variant="success">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Security Architecture</span>
        </Badge>
        <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
          Honest Cryptography &amp; Threat Boundaries
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
          Below is an accurate description of what SecureShare protects, how encryption works in
          your browser, and what limitations remain inherent to web-based encrypted file sharing.
        </p>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-2">
        {PILLARS.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="glass-card p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7C8CFF]/15 text-[#7C8CFF]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-white">
                {item.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {item.body}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <div className="glass-card border-emerald-500/25 p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            What the Backend Cannot Access
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            <li>&bull; Unencrypted document contents</li>
            <li>&bull; Original filename and MIME type (encrypted client-side)</li>
            <li>&bull; The 256-bit AES-GCM decryption key</li>
            <li>&bull; Plaintext sharing tokens at rest in PostgreSQL</li>
          </ul>
        </div>

        <div className="glass-card border-amber-500/25 p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            What Infrastructure Can Still Observe
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            <li>
              &bull; <strong>Network &amp; traffic metadata:</strong> Encrypted file size, upload
              and download timestamps, and IP addresses.
            </li>
            <li>
              &bull; <strong>Device compromise:</strong> Malware or malicious browser extensions on
              sender/recipient devices can read plaintext before encryption or after decryption.
            </li>
            <li>
              &bull; <strong>No recovery:</strong> Lost secret keys cannot be reset or recovered.
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-10 glass-card-elevated p-5 sm:p-8">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white sm:text-xl">
          Encrypted Container Format (v1)
        </h2>
        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-slate-100/90 p-4 font-mono text-xs text-slate-800 dark:border-white/10 dark:bg-slate-950 dark:text-slate-200">
          <pre>{`Header (39 bytes):
  [0..4]   Magic            "SSENC" (5 bytes)
  [5]      Version          0x01 (1 byte)
  [6]      Flags            0x00 (1 byte)
  [7..22]  File ID          Random 16 bytes
  [23..30] Nonce Prefix     Random 8 bytes
  [31..34] Chunk Size       Uint32 BE (4 bytes)
  [35..38] Chunk Count      Uint32 BE (4 bytes)

Chunks (repeated Chunk Count times):
  [0..3]   Ciphertext Len   Uint32 BE (chunk bytes + 16-byte GCM tag)
  [4..N]   AES-256-GCM      IV  = NoncePrefix || Uint32BE(chunkIndex)
                            AAD = "SSCHK" || Version || FileID || chunkIndex || chunkCount

Metadata Envelope (stored encrypted in PostgreSQL):
  AES-256-GCM with IV = NoncePrefix || 0xFFFFFFFF (reserved non-chunk counter)
  AAD = "SSMETA" || Version || FileID`}</pre>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#7C8CFF]/25 bg-[#7C8CFF]/[0.07] p-6">
        <div>
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Verify it yourself in browser DevTools
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Inspect outgoing network requests during upload — only ciphertext and encrypted
            metadata leave your device.
          </p>
        </div>
        <Link to="/upload">
          <Button leftIcon={<Upload className="h-4 w-4" />}>Upload a File</Button>
        </Link>
      </div>
    </div>
  </PageTransition>
);
