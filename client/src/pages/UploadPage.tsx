import React, { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Download,
  File as FileIcon,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { PageTransition } from '@/components/layout/PageTransition';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EncryptionStatus } from '@/components/upload/EncryptionStatus';
import { DEFAULT_MAX_FILE_SIZE_BYTES } from '@/crypto';
import {
  executeEncryptedUpload,
  validateSelectedFile,
  type UploadStage,
} from '@/services/shareWorkflow';
import { useToast } from '@/context/ToastContext';
import {
  DOWNLOAD_LIMIT_OPTIONS,
  EXPIRATION_OPTIONS,
  SUPPORTED_EXTENSIONS,
  formatBytes,
} from '@/utils/format';

const uploadOptionsSchema = z.object({
  expiresInSeconds: z.number().int().min(3600).max(2592000),
  maxDownloads: z.number().int().min(1).max(1000).nullable(),
});

type UploadOptionsForm = z.infer<typeof uploadOptionsSchema>;

export const UploadPage: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [stage, setStage] = useState<UploadStage>('waiting');
  const [encryptProgress, setEncryptProgress] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [transferError, setTransferError] = useState<string | null>(null);

  const { watch, setValue, handleSubmit } = useForm<UploadOptionsForm>({
    resolver: zodResolver(uploadOptionsSchema),
    defaultValues: {
      expiresInSeconds: 86400,
      maxDownloads: 5,
    },
  });

  const expiresInSeconds = watch('expiresInSeconds');
  const maxDownloads = watch('maxDownloads');

  const isBusy =
    stage === 'preparing' ||
    stage === 'encrypting' ||
    stage === 'uploading' ||
    stage === 'finalizing';

  const handleFileSelection = useCallback(
    (file: File | null) => {
      setTransferError(null);
      setEncryptProgress(0);
      setUploadProgress(0);
      setStage('waiting');

      if (!file) {
        setSelectedFile(null);
        setFileError(null);
        return;
      }

      const check = validateSelectedFile(file);
      if (!check.valid) {
        setSelectedFile(null);
        setFileError(check.error || 'Unsupported file.');
        toast({
          variant: 'error',
          title: 'File validation failed',
          description: check.error,
        });
        return;
      }

      setFileError(null);
      setSelectedFile(file);
    },
    [toast]
  );

  const onDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (isBusy) return;
    handleFileSelection(event.dataTransfer.files?.[0] ?? null);
  };

  const handleCancel = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStage('waiting');
    setEncryptProgress(0);
    setUploadProgress(0);
    setTransferError(null);
    toast({
      variant: 'info',
      title: 'Upload cancelled',
      description: 'No share link was finalized.',
    });
  };

  const onSubmit = async (values: UploadOptionsForm) => {
    if (!selectedFile) {
      setFileError('Please select a file before encrypting.');
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setTransferError(null);
    setEncryptProgress(0);
    setUploadProgress(0);

    try {
      const result = await executeEncryptedUpload({
        file: selectedFile,
        expiresInSeconds: values.expiresInSeconds,
        maxDownloads: values.maxDownloads,
        signal: controller.signal,
        onStageChange: setStage,
        onEncryptProgress: setEncryptProgress,
        onUploadProgress: setUploadProgress,
      });

      toast({
        variant: 'success',
        title: 'File encrypted & uploaded',
        description: 'Save your sharing link and one-time secret key now.',
      });

      navigate('/share-success', { state: { shareResult: result } });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to complete encrypted upload.';
      if (controller.signal.aborted) {
        setStage('waiting');
        return;
      }
      setStage('failed');
      setTransferError(message);
      toast({
        variant: 'error',
        title: 'Encrypted upload failed',
        description: message,
      });
    } finally {
      abortControllerRef.current = null;
    }
  };

  return (
    <PageTransition>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-6 dark:border-white/[0.08] md:flex-row md:items-end">
          <div>
            <Badge variant="brand">
              <Lock className="h-3 w-3" />
              <span>Encryption Studio</span>
            </Badge>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.03em] text-slate-950 dark:text-white sm:text-4xl">
              Encrypt &amp; Share a Document
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Your file is sealed chunk-by-chunk with AES-256-GCM inside your browser before a
              single encrypted byte is uploaded.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 self-start rounded-xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300 md:self-auto">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Zero-Key Upload · Max {formatBytes(DEFAULT_MAX_FILE_SIZE_BYTES, 0)}</span>
          </div>
        </div>

        {/* 2-Column Split Workbench */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="mt-8 grid gap-6 lg:grid-cols-12 lg:items-start"
        >
          {/* LEFT WORKSPACE: Dropzone + File Card + Live Pipeline */}
          <div className="space-y-5 lg:col-span-7">
            <div className="glass-card-elevated p-5 sm:p-7">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isBusy) setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={onDrop}
                onClick={() => !isBusy && fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isBusy) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                aria-label="Drop a file here or press enter to browse files"
                className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-12 text-center transition-all duration-300 sm:py-16 ${
                  isDragging
                    ? 'border-indigo-500 bg-indigo-50/90 shadow-glow dark:border-indigo-400 dark:bg-indigo-500/15'
                    : fileError
                      ? 'border-red-400 bg-red-50/60 dark:border-red-500/50 dark:bg-red-500/[0.05]'
                      : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-white/15 dark:bg-[#080C17]/70 dark:hover:border-indigo-400/60 dark:hover:bg-indigo-500/[0.06]'
                } ${isBusy ? 'pointer-events-none opacity-60' : ''}`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  disabled={isBusy}
                  onChange={(e) => handleFileSelection(e.target.files?.[0] ?? null)}
                />

                <motion.div
                  animate={isDragging ? { scale: 1.08, y: -4 } : { scale: 1, y: 0 }}
                  className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/15 via-violet-500/15 to-cyan-500/15 text-indigo-600 ring-1 ring-indigo-500/25 dark:text-indigo-400"
                >
                  <UploadCloud className="h-8 w-8" />
                </motion.div>

                <p className="mt-5 font-display text-lg font-bold text-slate-950 dark:text-white">
                  {isDragging ? 'Drop file to seal locally' : 'Drag & drop your file here'}
                </p>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  or{' '}
                  <span className="font-semibold text-indigo-600 underline-offset-4 group-hover:underline dark:text-indigo-400">
                    browse from your device
                  </span>
                </p>

                <div className="mt-5 flex flex-wrap justify-center gap-1.5">
                  {SUPPORTED_EXTENSIONS.slice(0, 7).map((ext) => (
                    <span
                      key={ext}
                      className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400"
                    >
                      {ext}
                    </span>
                  ))}
                  <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-slate-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400">
                    +any binary
                  </span>
                </div>
              </div>

              {fileError && (
                <p
                  role="alert"
                  className="mt-3 text-xs font-semibold text-red-600 dark:text-red-400"
                >
                  {fileError}
                </p>
              )}

              <AnimatePresence>
                {selectedFile && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-400/30 dark:bg-indigo-500/10"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm dark:bg-indigo-500">
                        <FileIcon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-950 dark:text-white">
                          {selectedFile.name}
                        </p>
                        <p className="mt-0.5 truncate font-mono text-xs text-slate-600 dark:text-slate-300">
                          {formatBytes(selectedFile.size)} &bull;{' '}
                          {selectedFile.type || 'application/octet-stream'}
                        </p>
                      </div>
                    </div>

                    {!isBusy && (
                      <button
                        type="button"
                        onClick={() => {
                          handleFileSelection(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="shrink-0 rounded-xl p-2 text-slate-500 transition-colors hover:bg-red-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-500/20 dark:hover:text-red-400"
                        aria-label="Remove selected file"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Live Encryption & Upload Pipeline */}
            <EncryptionStatus
              stage={stage}
              encryptProgress={encryptProgress}
              uploadProgress={uploadProgress}
              errorMessage={transferError}
            />
          </div>

          {/* RIGHT WORKSPACE: Vault Policies & Submit */}
          <div className="glass-card-elevated p-5 sm:p-6 lg:sticky lg:top-24 lg:col-span-5">
            <div className="flex items-center gap-2 border-b border-slate-200/80 pb-4 dark:border-white/[0.08]">
              <SlidersHorizontal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                Vault Access Policy
              </h2>
            </div>

            {/* Expiration Picker */}
            <div className="mt-5">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <Clock className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>Link Expiration</span>
              </span>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {EXPIRATION_OPTIONS.map((opt) => {
                  const active = expiresInSeconds === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isBusy}
                      onClick={() => setValue('expiresInSeconds', opt.value)}
                      className={`rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                        active
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-950 shadow-sm dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-white'
                          : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300 dark:hover:border-white/20'
                      }`}
                    >
                      <p className="text-sm font-semibold">{opt.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{opt.badge}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Download Limit Picker */}
            <div className="mt-6">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <Download className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                <span>Download Limit</span>
              </span>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {DOWNLOAD_LIMIT_OPTIONS.map((opt) => {
                  const active = maxDownloads === opt.value;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      disabled={isBusy}
                      onClick={() => setValue('maxDownloads', opt.value)}
                      className={`rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                        active
                          ? 'border-violet-500 bg-violet-50 text-violet-950 shadow-sm dark:border-violet-400 dark:bg-violet-500/20 dark:text-white'
                          : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300 dark:hover:border-white/20'
                      }`}
                    >
                      <p className="text-sm font-semibold">{opt.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Security Guarantee Checklist */}
            <div className="surface-muted mt-6 space-y-2 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Active Protections
              </p>
              {[
                '256-bit key generated locally in browser',
                'Filename & MIME type encrypted client-side',
                'Secret key never transmitted to backend',
              ].map((line) => (
                <div
                  key={line}
                  className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{line}</span>
                </div>
              ))}
            </div>

            {/* Primary CTA */}
            <div className="mt-6 space-y-2.5">
              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={!selectedFile || isBusy}
                isLoading={isBusy}
                leftIcon={<Lock className="h-4 w-4" />}
              >
                {isBusy ? 'Encrypting & Uploading...' : 'Encrypt & Generate Link'}
              </Button>

              {isBusy && (
                <Button
                  type="button"
                  variant="danger"
                  className="w-full"
                  onClick={handleCancel}
                  leftIcon={<XCircle className="h-4 w-4" />}
                >
                  Cancel Upload
                </Button>
              )}
            </div>
          </div>
        </form>
      </div>
    </PageTransition>
  );
};
