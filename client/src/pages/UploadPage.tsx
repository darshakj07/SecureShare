import React, { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Clock,
  Download,
  File as FileIcon,
  Lock,
  ShieldCheck,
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
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="text-center">
          <Badge variant="brand">
            <Lock className="h-3 w-3" />
            <span>Client-Side Encryption</span>
          </Badge>
          <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            Encrypt &amp; Share a Document
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 dark:text-slate-400 sm:text-base">
            Files are encrypted inside your browser with AES-256-GCM before upload. Plaintext never
            leaves your device.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-6 sm:mt-10">
          <div className="glass-card-elevated p-5 sm:p-8">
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
              className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-10 text-center transition-all duration-300 sm:px-6 sm:py-12 ${
                isDragging
                  ? 'border-[#7C8CFF] bg-[#7C8CFF]/10 shadow-glow'
                  : fileError
                    ? 'border-red-500/50 bg-red-500/[0.04]'
                    : 'border-slate-300 hover:border-[#7C8CFF]/70 hover:bg-[#7C8CFF]/[0.04] dark:border-white/15 dark:hover:border-[#7C8CFF]/60'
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
                className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7C8CFF]/20 to-[#A78BFA]/20 text-[#7C8CFF] ring-1 ring-[#7C8CFF]/30 sm:h-16 sm:w-16"
              >
                <UploadCloud className="h-7 w-7 sm:h-8 sm:w-8" />
              </motion.div>

              <p className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-white sm:text-lg">
                {isDragging ? 'Release to select file' : 'Drag & drop your file here'}
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                or{' '}
                <span className="font-semibold text-[#7C8CFF] underline-offset-4 group-hover:underline">
                  browse files
                </span>
              </p>
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Max {formatBytes(DEFAULT_MAX_FILE_SIZE_BYTES, 0)} (Supabase Free tier compatible)
                &bull; Supported: {SUPPORTED_EXTENSIONS.slice(0, 7).join(', ')} &amp; more
              </p>
            </div>

            {fileError && (
              <p role="alert" className="mt-3 text-xs font-medium text-red-500 dark:text-red-400">
                {fileError}
              </p>
            )}

            <AnimatePresence>
              {selectedFile && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-[#7C8CFF]/30 bg-[#7C8CFF]/[0.07] p-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7C8CFF]/20 text-[#7C8CFF]">
                      <FileIcon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {selectedFile.name}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-400">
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
                      className="shrink-0 rounded-lg p-2 text-slate-500 transition-colors hover:bg-red-500/15 hover:text-red-400"
                      aria-label="Remove selected file"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mt-7 grid gap-6 md:grid-cols-2">
              <div>
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  <Clock className="h-3.5 w-3.5 text-[#7C8CFF]" />
                  <span>Link Expiration</span>
                </span>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  {EXPIRATION_OPTIONS.map((opt) => {
                    const active = expiresInSeconds === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setValue('expiresInSeconds', opt.value)}
                        className={`rounded-xl border px-3 py-2.5 text-left transition-all ${
                          active
                            ? 'border-[#7C8CFF] bg-[#7C8CFF]/15 text-slate-950 shadow-glow dark:text-white'
                            : 'border-slate-200 bg-white/50 text-slate-700 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300 dark:hover:border-white/20'
                        }`}
                      >
                        <p className="text-sm font-semibold">{opt.label}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {opt.badge}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  <Download className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>Download Limit</span>
                </span>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  {DOWNLOAD_LIMIT_OPTIONS.map((opt) => {
                    const active = maxDownloads === opt.value;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setValue('maxDownloads', opt.value)}
                        className={`rounded-xl border px-3 py-2.5 text-left transition-all ${
                          active
                            ? 'border-[#A78BFA] bg-[#A78BFA]/15 text-slate-950 shadow-glow-violet dark:text-white'
                            : 'border-slate-200 bg-white/50 text-slate-700 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300 dark:hover:border-white/20'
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
            </div>

            <div className="mt-7">
              <EncryptionStatus
                stage={stage}
                encryptProgress={encryptProgress}
                uploadProgress={uploadProgress}
                errorMessage={transferError}
              />
            </div>

            <div className="mt-7 flex flex-col gap-4 border-t border-slate-200/70 pt-6 dark:border-white/[0.08] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
                <span>256-bit key generated locally &bull; Never transmitted to backend</span>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                {isBusy && (
                  <Button
                    type="button"
                    variant="danger"
                    onClick={handleCancel}
                    leftIcon={<XCircle className="h-4 w-4" />}
                  >
                    Cancel Upload
                  </Button>
                )}
                <Button
                  type="submit"
                  size="lg"
                  disabled={!selectedFile || isBusy}
                  isLoading={isBusy}
                  leftIcon={<Lock className="h-4 w-4" />}
                >
                  {isBusy ? 'Encrypting & Uploading...' : 'Encrypt & Generate Link'}
                </Button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </PageTransition>
  );
};
