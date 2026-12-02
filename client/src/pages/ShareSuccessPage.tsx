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
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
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
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 26 }}
          className="text-center"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Badge variant="success">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Encryption Completed</span>
            </Badge>
            <Badge variant="brand">
              <Check className="h-3.5 w-3.5" />
              <span>Upload Completed</span>
            </Badge>
          </div>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-950 dark:text-white sm:text-3xl">
            {revoked ? 'Share Revoked & Deleted' : 'Your Encrypted Vault Is Ready'}
          </h1>
          <p className="mx-auto mt-2 max-w-xl break-words text-sm text-slate-600 dark:text-slate-400">
            {shareResult.fileName} ({formatBytes(shareResult.originalSize)} &rarr;{' '}
            {formatBytes(shareResult.encryptedSize)} encrypted across {shareResult.chunkCount}{' '}
            chunk{shareResult.chunkCount > 1 ? 's' : ''})
          </p>
        </motion.div>

        <div className="mt-7 flex items-start gap-3.5 rounded-2xl border border-amber-500/35 bg-amber-500/[0.08] p-4 sm:p-5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500 dark:text-amber-400" />
          <div className="text-xs leading-relaxed text-amber-900 dark:text-amber-200 sm:text-sm">
            <p className="font-semibold">
              Displayed only once — share the URL and secret key over separate channels.
            </p>
            <p className="mt-1 opacity-90">
              SecureShare never stores your secret key in PostgreSQL, logs, or browser storage. If
              the key is lost, the original file cannot be recovered.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <div className="glass-card-elevated p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  <Link2 className="h-4 w-4 text-[#7C8CFF]" />
                  1. Unique Sharing URL
                </span>
                <Badge variant="neutral">Channel A</Badge>
              </div>
              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="text"
                  readOnly
                  value={shareResult.shareUrl}
                  aria-label="Unique sharing URL"
                  className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#7C8CFF] dark:border-white/10 dark:bg-[#080B14] dark:text-slate-200"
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
            </div>

            <div className="glass-card-elevated glow-border p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  <KeyRound className="h-4 w-4 text-[#A78BFA]" />
                  2. Secret Encryption Key
                </span>
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                >
                  {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showKey ? 'Hide' : 'Show'}
                </button>
              </div>
              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                <input
                  type={showKey ? 'text' : 'password'}
                  readOnly
                  value={shareResult.secretKey}
                  aria-label="Secret encryption key"
                  className="w-full min-w-0 rounded-xl border border-[#A78BFA]/35 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#A78BFA] dark:bg-[#080B14] dark:text-[#C4B5FD]"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCopyKey}
                  disabled={revoked}
                  className="shrink-0"
                  leftIcon={
                    keyClipboard.copied ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )
                  }
                >
                  {keyClipboard.copied ? 'Copied' : 'Copy Key'}
                </Button>
              </div>
              <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                Recommended: send the URL via email and send this key over Signal, SMS, or voice.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="glass-card p-4">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Clock className="h-4 w-4 text-[#7C8CFF]" />
                  <span>Expires On</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                  {formatExactDate(shareResult.expiresAt)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatRelativeExpiry(shareResult.expiresAt)}
                </p>
              </div>

              <div className="glass-card p-4">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Download className="h-4 w-4 text-[#A78BFA]" />
                  <span>Download Limit</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                  {shareResult.maxDownloads === null
                    ? 'Unlimited downloads'
                    : `Maximum ${shareResult.maxDownloads} download${shareResult.maxDownloads > 1 ? 's' : ''}`}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enforced atomically in PostgreSQL
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-5 lg:col-span-4">
            <div className="glass-card flex flex-col items-center p-6 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Share URL QR Code
              </p>
              <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-transparent dark:shadow-md">
                <QRCodeSVG
                  value={shareResult.shareUrl}
                  size={160}
                  level="M"
                  includeMargin={false}
                  bgColor="#FFFFFF"
                  fgColor="#080B14"
                />
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                Encodes only the sharing URL — never includes your secret key.
              </p>
            </div>

            <div className="space-y-2.5">
              <Button
                type="button"
                className="w-full"
                onClick={() => navigate('/upload', { replace: true })}
                leftIcon={<Upload className="h-4 w-4" />}
              >
                Encrypt Another File
              </Button>
              {!revoked && (
                <Button
                  type="button"
                  variant="danger"
                  className="w-full"
                  onClick={() => setRevokeModalOpen(true)}
                  leftIcon={<Trash2 className="h-4 w-4" />}
                >
                  Revoke Share Now
                </Button>
              )}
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
