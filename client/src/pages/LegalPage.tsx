import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, FileText, Shield } from 'lucide-react';
import { PageTransition } from '@/components/layout/PageTransition';
import { Badge } from '@/components/ui/Badge';

interface LegalPageProps {
  mode: 'privacy' | 'terms';
}

export const LegalPage: React.FC<LegalPageProps> = ({ mode }) => {
  const isPrivacy = mode === 'privacy';

  return (
    <PageTransition>
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-[#7C8CFF] dark:text-slate-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to SecureShare
        </Link>

        <div className="mt-5">
          <Badge variant="neutral">
            {isPrivacy ? <Shield className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
            <span>{isPrivacy ? 'Privacy Policy' : 'Terms of Service'}</span>
          </Badge>
          <h1 className="mt-3 font-display text-3xl font-bold text-slate-950 dark:text-white">
            {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
          </h1>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Initial template &bull; Updated December 2026
          </p>
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-500/[0.08] p-4 text-xs text-amber-900 dark:text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <p>
            <strong>Draft Notice:</strong> This legal document is an initial baseline template and
            must undergo professional legal review before public commercial launch.
          </p>
        </div>

        <div className="glass-card mt-6 space-y-6 p-6 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:p-8">
          {isPrivacy ? (
            <>
              <section>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  1. Information Collected &amp; Metadata Processed
                </h2>
                <p className="mt-2">
                  SecureShare does not collect user accounts for guest sharing. File contents,
                  filenames, and MIME types are encrypted in your browser before transmission. Our
                  backend processes only hashed sharing tokens, encrypted metadata envelopes,
                  encrypted byte sizes, chunk counts, expiration timestamps, and download counters.
                </p>
              </section>
              <section>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  2. Storage Retention &amp; Expiration
                </h2>
                <p className="mt-2">
                  Encrypted objects in Supabase Storage remain private and are automatically purged
                  after the expiration window you choose (1 hour to 30 days) or upon manual
                  revocation.
                </p>
              </section>
              <section>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  3. Logging &amp; Security Limitations
                </h2>
                <p className="mt-2">
                  Application logs never record plaintext sharing tokens, revocation tokens, or
                  encryption keys. However, hosting and network layers (such as reverse proxies and
                  rate limiters) may transiently process IP addresses and request timestamps for
                  abuse prevention.
                </p>
              </section>
            </>
          ) : (
            <>
              <section>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  1. User Responsibilities
                </h2>
                <p className="mt-2">
                  You are responsible for the legality of files you encrypt and share using
                  SecureShare, and for safeguarding your secret decryption keys. Do not transmit
                  malware or unlawful content.
                </p>
              </section>
              <section>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  2. Key Loss &amp; Temporary Storage
                </h2>
                <p className="mt-2">
                  SecureShare is designed for ephemeral encrypted transfer, not long-term archival
                  backup. Lost secret keys or expired shares cannot be recovered by support.
                </p>
              </section>
              <section>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  3. Security Limitations &amp; Availability
                </h2>
                <p className="mt-2">
                  While we implement strong browser-side AES-256-GCM encryption and private cloud
                  storage, no online service guarantees absolute immunity against endpoint malware
                  or network metadata analysis.
                </p>
              </section>
            </>
          )}
        </div>
      </div>
    </PageTransition>
  );
};
