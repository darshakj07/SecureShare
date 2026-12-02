import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { PageTransition } from '@/components/layout/PageTransition';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { useClipboard } from '@/hooks/useClipboard';
import { useToast } from '@/context/ToastContext';
import { revokeShare } from '@/services/api';
import type { ShareCreationResult } from '@/services/shareWorkflow';
import { formatBytes, formatExactDate, formatRelativeExpiry } from '@/utils/format';

interface LocationState {
  shareResult?: ShareCreationResult;
}

export const ShareSuccessPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const state = (location.state as LocationState | null) ?? null;
  const shareResult = state?.shareResult;

  const linkClipboard = useClipboard();
  const keyClipboard = useClipboard();
  const [showKey, setShowKey] = useState(true);
  const [revokeModalOpen, setRevokeModalOpen] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [revoked, setRevoked] = useState(false);

  if (!shareResult) {
    return (
      <PageTransition>
        <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <h1 className="mt-6 font-display text-2xl font-bold text-slate-950 dark:text-white">
            One-Time Secret Key Cleared
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            For security, SecureShare displays the secret encryption key only once in memory and
            never saves it to local storage or backend databases. Refreshing this page permanently
            clears the key.
          </p>
          <div className="mt-7">
            <Link to="/upload">
              <Button leftIcon={<Upload className="h-4 w-4" />}>Encrypt Another File</Button>
            </Link>
          </div>
        </div>
      </PageTransition>
    );
  }

  const handleCopyLink = async () => {
    const ok = await linkClipboard.copy(shareResult.shareUrl);
    if (ok) {
      toast({
        variant: 'success',
        title: 'Sharing URL copied',
        description: 'Send the secret key through a different channel.',
      });
    }
  };

  const handleCopyKey = async () => {
    const ok = await keyClipboard.copy(shareResult.secretKey);
    if (ok) {
      toast({
        variant: 'success',
        title: 'Secret key copied',
        description: 'Keep this separate from the sharing link.',
      });
    }
  };

  const handleRevoke = async () => {
    setIsRevoking(true);
    try {
      await revokeShare(shareResult.token, shareResult.revocationToken);
      setRevoked(true);
      setRevokeModalOpen(false);
      toast({
        variant: 'success',
        title: 'Share permanently revoked',
        description: 'The encrypted file has been deleted from private storage.',
      });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Revocation failed',
        description: err instanceof Error ? err.message : 'Unable to revoke share.',
      });
    } finally {
      setIsRevoking(false);
    }
  };

  return (
    <PageTransition>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        {/* Top Vault Ready Banner */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card-elevated glow-border p-6 sm:p-8"
        >
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="success">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Encryption Completed</span>
                  </Badge>
                  <Badge variant="brand">
                    <Check className="h-3.5 w-3.5" />
                    <span>Upload Completed</span>
                  </Badge>
                </div>
                <h1 className="mt-2.5 font-display text-2xl font-bold text-slate-950 dark:text-white sm:text-3xl">
                  {revoked ? 'Share Revoked & Deleted' : 'Encrypted Vault Ready'}
                </h1>
                <p className="mt-1 break-all text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                  {shareResult.fileName} &bull; {formatBytes(shareResult.originalSize)} &rarr;{' '}
                  {formatBytes(shareResult.encryptedSize)} ({shareResult.chunkCount} chunk
                  {shareResult.chunkCount > 1 ? 's' : ''})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate('/upload', { replace: true })}
                leftIcon={<Upload className="h-4 w-4" />}
              >
                New File
              </Button>
              {!revoked && (
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => setRevokeModalOpen(true)}
                  leftIcon={<Trash2 className="h-4 w-4" />}
                >
                  Revoke Share
                </Button>
              )}
            </div>
          </div>

          {/* Telemetry strip */}
          <div className="mt-6 grid gap-3 border-t border-slate-200/80 pt-5 dark:border-white/[0.08] sm:grid-cols-2">
            <div className="surface-muted flex items-center gap-3 p-3.5">
              <Clock className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Expires On
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {formatExactDate(shareResult.expiresAt)}{' '}
                  <span className="font-normal text-slate-500 dark:text-slate-400">
                    ({formatRelativeExpiry(shareResult.expiresAt)})
                  </span>
                </p>
              </div>
            </div>
            <div className="surface-muted flex items-center gap-3 p-3.5">
              <Download className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Download Limit
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {shareResult.maxDownloads === null
                    ? 'Unlimited downloads'
                    : `Maximum ${shareResult.maxDownloads} download${shareResult.maxDownloads > 1 ? 's' : ''}`}
                </p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Out-of-Band Warning */}
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-xs leading-relaxed text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/[0.08] dark:text-amber-200 sm:text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <p>
            <strong>Send URL &amp; Key through separate channels.</strong> Your secret decryption
            key is displayed only once and never saved on any server. If lost, the document cannot
            be recovered.
          </p>
        </div>

        {/* Dual-Channel Handoff Grid */}
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          {/* Channel A: URL + QR */}
          <div className="glass-card p-6 lg:col-span-6">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                <Link2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Channel A · Sharing URL
              </span>
              <Badge variant="neutral">Link Only</Badge>
            </div>

            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                readOnly
                value={shareResult.shareUrl}
                aria-label="Unique sharing URL"
                className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-white/10 dark:bg-[#06080F] dark:text-slate-200"
              />
              <Button
                type="button"
                onClick={handleCopyLink}
                disabled={revoked}
                className="shrink-0"
                leftIcon={
                  linkClipboard.copied ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )
                }
              >
                {linkClipboard.copied ? 'Copied' : 'Copy URL'}
              </Button>
            </div>

            <div className="mt-6 flex flex-col items-center rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 text-center dark:border-white/[0.07] dark:bg-[#06080F]/60">
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-transparent">
                <QRCodeSVG
                  value={shareResult.shareUrl}
                  size={148}
                  level="M"
                  includeMargin={false}
                  bgColor="#FFFFFF"
                  fgColor="#06080F"
                />
              </div>
              <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
                QR code encodes only the sharing URL — never the secret key.
              </p>
            </div>
          </div>

          {/* Channel B: Secret Key */}
          <div className="glass-card glow-border flex flex-col justify-between p-6 lg:col-span-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  <KeyRound className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                  Channel B · Secret Encryption Key
                </span>
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                >
                  {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showKey ? 'Hide' : 'Show'}
                </button>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <input
                  type={showKey ? 'text' : 'password'}
                  readOnly
                  value={shareResult.secretKey}
                  aria-label="Secret encryption key"
                  className="w-full min-w-0 rounded-xl border border-violet-300 bg-violet-50/50 px-3.5 py-2.5 font-mono text-xs font-semibold text-violet-950 focus:outline-none focus:ring-2 focus:ring-violet-500 dark:border-violet-400/35 dark:bg-[#06080F] dark:text-violet-200"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCopyKey}
                  disabled={revoked}
                  className="shrink-0"
                  leftIcon={
                    keyClipboard.copied ? (
                      <Check className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )
                  }
                >
                  {keyClipboard.copied ? 'Copied' : 'Copy Key'}
                </Button>
              </div>
            </div>

            <div className="surface-muted mt-6 space-y-2.5 p-4 text-xs text-slate-600 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-white">
                Recommended Delivery Pattern
              </p>
              <p>1. Send the Sharing URL via email, Slack, or ticket.</p>
              <p>2. Send the SSK1 Secret Key separately via Signal, SMS, or voice.</p>
              <p>3. Both are required locally in the recipient&apos;s browser to decrypt.</p>
            </div>
          </div>
        </div>

        <Modal
          isOpen={revokeModalOpen}
          onClose={() => setRevokeModalOpen(false)}
          title="Revoke this encrypted share?"
          description="This immediately invalidates the link and removes the encrypted object from private Supabase Storage."
        >
          <div className="flex justify-end gap-2.5">
            <Button variant="ghost" onClick={() => setRevokeModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" isLoading={isRevoking} onClick={handleRevoke}>
              Confirm Revoke
            </Button>
          </div>
        </Modal>
      </div>
    </PageTransition>
  );
};
