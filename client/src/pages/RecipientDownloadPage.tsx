import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  FileLock2,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { PageTransition } from '@/components/layout/PageTransition';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { CryptoEngineError } from '@/crypto';
import { getShareMetadata, ShareApiError, type PublicShareMetadata } from '@/services/api';
import {
  executeEncryptedDownload,
  triggerBrowserDownload,
  type DecryptedDownloadOutput,
} from '@/services/shareWorkflow';
import { useToast } from '@/context/ToastContext';
import { formatBytes, formatExactDate, formatRelativeExpiry } from '@/utils/format';

const keyFormSchema = z.object({
  secretKey: z.string().trim().min(10, 'Please enter the full secret key (starts with SSK1.).'),
});

type KeyFormValues = z.infer<typeof keyFormSchema>;

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; meta: PublicShareMetadata }
  | { kind: 'expired' }
  | { kind: 'exhausted' }
  | { kind: 'invalid'; message: string }
  | { kind: 'network'; message: string };

type DecryptPhase = 'idle' | 'verifying_key' | 'downloading' | 'decrypting' | 'ready';

export const RecipientDownloadPage: React.FC = () => {
  const { token = '' } = useParams<{ token: string }>();
  const { toast } = useToast();
  const abortRef = useRef<AbortController | null>(null);

  const [loadState, setLoadState] = useState<LoadState>({ kind: 'loading' });
  const [showKey, setShowKey] = useState(false);
  const [phase, setPhase] = useState<DecryptPhase>('idle');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [decryptProgress, setDecryptProgress] = useState(0);
  const [decryptError, setDecryptError] = useState<{
    title: string;
    detail: string;
  } | null>(null);
  const [decryptedOutput, setDecryptedOutput] = useState<DecryptedDownloadOutput | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<KeyFormValues>({
    resolver: zodResolver(keyFormSchema),
    defaultValues: { secretKey: '' },
  });

  const fetchMetadata = useCallback(async () => {
    if (!token || token.length < 16) {
      setLoadState({
        kind: 'invalid',
        message: 'This sharing link is invalid or incomplete.',
      });
      return;
    }

    setLoadState({ kind: 'loading' });
    try {
      const meta = await getShareMetadata(token);
      if (meta.status === 'expired' || new Date(meta.expiresAt).getTime() <= Date.now()) {
        setLoadState({ kind: 'expired' });
        return;
      }
      if (
        meta.status === 'exhausted' ||
        (meta.maxDownloads !== null && meta.downloadCount >= meta.maxDownloads)
      ) {
        setLoadState({ kind: 'exhausted' });
        return;
      }
      if (meta.status === 'revoked') {
        setLoadState({
          kind: 'invalid',
          message: 'This share link has been revoked by the sender.',
        });
        return;
      }
      setLoadState({ kind: 'ready', meta });
    } catch (err) {
      if (err instanceof ShareApiError) {
        if (err.code === 'SHARE_EXPIRED' || err.status === 410) {
          setLoadState({ kind: 'expired' });
          return;
        }
        if (err.code === 'DOWNLOAD_LIMIT_REACHED') {
          setLoadState({ kind: 'exhausted' });
          return;
        }
        if (err.code === 'NETWORK_ERROR') {
          setLoadState({ kind: 'network', message: err.message });
          return;
        }
        setLoadState({
          kind: 'invalid',
          message: 'This share link is invalid, expired, or no longer available.',
        });
        return;
      }
      setLoadState({
        kind: 'network',
        message: 'Unable to connect to SecureShare. Please retry.',
      });
    }
  }, [token]);

  useEffect(() => {
    void fetchMetadata();
    return () => {
      abortRef.current?.abort();
    };
  }, [fetchMetadata]);

  const onDecrypt = async (values: KeyFormValues) => {
    if (loadState.kind !== 'ready') return;

    const controller = new AbortController();
    abortRef.current = controller;
    setDecryptError(null);
    setDownloadProgress(0);
    setDecryptProgress(0);
    setDecryptedOutput(null);

    try {
      const output = await executeEncryptedDownload({
        token,
        secretKeyInput: values.secretKey,
        shareMeta: loadState.meta,
        signal: controller.signal,
        onDownloadProgress: setDownloadProgress,
        onDecryptProgress: setDecryptProgress,
        onPhaseChange: setPhase,
      });

      setDecryptedOutput(output);
      setLoadState({
        kind: 'ready',
        meta: {
          ...loadState.meta,
          downloadCount: loadState.meta.downloadCount + 1,
          remainingDownloads: output.remainingDownloads,
        },
      });

      toast({
        variant: 'success',
        title: 'Integrity verified & file decrypted',
        description: `${output.metadata.name} is ready to save to your device.`,
      });
    } catch (err) {
      setPhase('idle');
      if (err instanceof CryptoEngineError) {
        if (
          err.code === 'INVALID_KEY_FORMAT' ||
          err.code === 'INVALID_KEY_CHECKSUM' ||
          err.code === 'AUTHENTICATION_FAILED'
        ) {
          setDecryptError({
            title: 'Incorrect encryption key or tampered data',
            detail: err.message,
          });
        } else {
          setDecryptError({
            title: 'File integrity verification failed',
            detail: err.message,
          });
        }
        toast({
          variant: 'error',
          title: 'Decryption failed',
          description: err.message,
        });
        return;
      }

      if (err instanceof ShareApiError) {
        if (err.code === 'SHARE_EXPIRED') {
          setLoadState({ kind: 'expired' });
          return;
        }
        if (err.code === 'DOWNLOAD_LIMIT_REACHED') {
          setLoadState({ kind: 'exhausted' });
          return;
        }
        setDecryptError({
          title: 'Download unavailable',
          detail: err.message,
        });
        toast({ variant: 'error', title: 'Download error', description: err.message });
        return;
      }

      setDecryptError({
        title: 'Decryption failed',
        detail: 'An unexpected error occurred during decryption.',
      });
    } finally {
      abortRef.current = null;
    }
  };

  const isProcessing =
    phase === 'verifying_key' || phase === 'downloading' || phase === 'decrypting';

  return (
    <PageTransition>
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6 sm:py-16">
        {loadState.kind === 'loading' && (
          <div className="glass-card-elevated space-y-5 p-6 sm:p-8" aria-busy="true">
            <div className="flex flex-col items-center gap-3">
              <Skeleton className="h-16 w-16 rounded-2xl" />
              <Skeleton className="h-6 w-52" />
              <Skeleton className="h-4 w-72" />
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <Skeleton className="h-16 rounded-xl" />
              <Skeleton className="h-16 rounded-xl" />
            </div>
            <Skeleton className="h-12 rounded-xl" />
            <Skeleton className="h-12 rounded-2xl" />
          </div>
        )}

        {(loadState.kind === 'expired' ||
          loadState.kind === 'exhausted' ||
          loadState.kind === 'invalid' ||
          loadState.kind === 'network') && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card-elevated p-6 text-center sm:p-10"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400">
              {loadState.kind === 'expired' ? (
                <Clock className="h-8 w-8" />
              ) : (
                <ShieldAlert className="h-8 w-8" />
              )}
            </div>
            <h1 className="mt-5 font-display text-2xl font-bold text-slate-950 dark:text-white">
              {loadState.kind === 'expired'
                ? 'This Share Link Has Expired'
                : loadState.kind === 'exhausted'
                  ? 'Download Limit Reached'
                  : loadState.kind === 'network'
                    ? 'Connection Unavailable'
                    : 'Invalid or Unavailable Link'}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {loadState.kind === 'expired'
                ? 'The document passed its configured expiration time and is no longer accessible.'
                : loadState.kind === 'exhausted'
                  ? 'This encrypted document has reached its maximum authorized download quota.'
                  : loadState.message}
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {loadState.kind === 'network' && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void fetchMetadata()}
                  leftIcon={<RefreshCw className="h-4 w-4" />}
                >
                  Retry
                </Button>
              )}
              <Link to="/upload">
                <Button leftIcon={<Upload className="h-4 w-4" />}>Share a New File</Button>
              </Link>
            </div>
          </motion.div>
        )}

        {loadState.kind === 'ready' && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card-elevated glow-border overflow-hidden"
          >
            {/* Dynamic Top Accent Strip */}
            <div
              className={`h-1.5 w-full ${
                decryptedOutput
                  ? 'bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500'
                  : 'bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400'
              }`}
            />

            <div className="p-6 sm:p-8">
              <div className="text-center">
                <div
                  className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
                    decryptedOutput
                      ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
                      : 'bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400'
                  }`}
                >
                  {decryptedOutput ? (
                    <FileCheck2 className="h-8 w-8" />
                  ) : (
                    <FileLock2 className="h-8 w-8" />
                  )}
                </div>

                <div className="mt-4 flex justify-center">
                  <Badge variant={decryptedOutput ? 'success' : 'brand'}>
                    {decryptedOutput ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Authenticated &amp; Decrypted Locally</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        <span>End-to-End Encrypted Vault</span>
                      </>
                    )}
                  </Badge>
                </div>

                <h1 className="mt-3 break-words font-display text-2xl font-bold text-slate-950 dark:text-white">
                  {decryptedOutput ? decryptedOutput.metadata.name : 'Encrypted Document Ready'}
                </h1>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  {decryptedOutput
                    ? `Verified ${formatBytes(decryptedOutput.metadata.size)} original file ready to save.`
                    : 'Enter the secret key sent separately to unlock and decrypt this file inside your browser.'}
                </p>
              </div>

              {/* Telemetry Grid */}
              <div className="surface-muted mt-6 grid grid-cols-2 gap-3 p-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Encrypted Size
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                    {formatBytes(loadState.meta.encryptedFileSize)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Expires
                  </p>
                  <p
                    className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white"
                    title={formatExactDate(loadState.meta.expiresAt)}
                  >
                    {formatRelativeExpiry(loadState.meta.expiresAt)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Remaining Downloads
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                    {loadState.meta.remainingDownloads === null
                      ? 'Unlimited'
                      : loadState.meta.remainingDownloads}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Cipher Suite
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    AES-256-GCM v{loadState.meta.encryptionVersion}
                  </p>
                </div>
              </div>

              {decryptedOutput ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="mt-6 space-y-4"
                >
                  <div className="flex items-start gap-3 rounded-xl border border-emerald-300 bg-emerald-50/90 p-4 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/[0.08] dark:text-emerald-200">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <p>
                      All {loadState.meta.chunkCount} encrypted chunk
                      {loadState.meta.chunkCount > 1 ? 's' : ''} passed AES-256-GCM integrity
                      authentication locally in your browser.
                    </p>
                  </div>

                  <Button
                    type="button"
                    size="lg"
                    className="w-full"
                    onClick={() =>
                      triggerBrowserDownload(decryptedOutput.blob, decryptedOutput.metadata.name)
                    }
                    leftIcon={<Download className="h-4 w-4" />}
                  >
                    Download Original File
                  </Button>
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit(onDecrypt)} className="mt-6 space-y-4">
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      <label htmlFor="secretKey" className="flex items-center gap-1.5">
                        <KeyRound className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                        Secret Encryption Key
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowKey((prev) => !prev)}
                        className="inline-flex items-center gap-1 normal-case font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                      >
                        {showKey ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" /> Hide
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" /> Show
                          </>
                        )}
                      </button>
                    </div>

                    <input
                      id="secretKey"
                      type={showKey ? 'text' : 'password'}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="SSK1.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                      disabled={isProcessing}
                      {...register('secretKey')}
                      className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-xs text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 dark:border-white/15 dark:bg-[#06080F] dark:text-slate-100"
                    />

                    {errors.secretKey && (
                      <p role="alert" className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                        {errors.secretKey.message}
                      </p>
                    )}
                  </div>

                  {isProcessing && (
                    <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-400/25 dark:bg-indigo-500/10">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                        <span>
                          {phase === 'verifying_key'
                            ? 'Verifying secret key locally...'
                            : phase === 'downloading'
                              ? 'Downloading encrypted container...'
                              : 'Authenticating & decrypting chunks...'}
                        </span>
                        <span className="font-mono text-indigo-600 dark:text-indigo-400">
                          {phase === 'downloading'
                            ? `${downloadProgress}%`
                            : phase === 'decrypting'
                              ? `${decryptProgress}%`
                              : '...'}
                        </span>
                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                        <motion.div
                          initial={{ width: '10%' }}
                          animate={{
                            width:
                              phase === 'verifying_key'
                                ? '20%'
                                : phase === 'downloading'
                                  ? `${Math.max(10, downloadProgress)}%`
                                  : `${Math.max(10, decryptProgress)}%`,
                          }}
                          className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500 dark:from-indigo-400 dark:to-cyan-400"
                        />
                      </div>
                    </div>
                  )}

                  {decryptError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50/90 p-3.5 text-xs text-red-800 dark:border-red-500/35 dark:bg-red-500/[0.08] dark:text-red-300"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                      <div>
                        <p className="font-semibold">{decryptError.title}</p>
                        <p className="mt-0.5 opacity-90">{decryptError.detail}</p>
                      </div>
                    </div>
                  )}

                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    isLoading={isProcessing}
                    leftIcon={<ShieldCheck className="h-4 w-4" />}
                  >
                    {isProcessing ? 'Decrypting Locally...' : 'Verify & Decrypt File'}
                  </Button>

                  <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
                    Processed strictly inside your browser — your secret key never leaves this
                    device.
                  </p>
                </form>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </PageTransition>
  );
};
