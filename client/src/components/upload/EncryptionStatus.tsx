import React from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Cpu,
  FileSearch,
  Lock,
  Sparkles,
} from 'lucide-react';
import type { UploadStage } from '@/services/shareWorkflow';

interface EncryptionStatusProps {
  stage: UploadStage;
  encryptProgress: number;
  uploadProgress: number;
  errorMessage?: string | null;
}

const STAGE_META: Record<
  UploadStage,
  { label: string; sublabel: string; icon: React.ComponentType<{ className?: string }> }
> = {
  waiting: {
    label: 'Waiting for file',
    sublabel: 'Select or drop a document above to begin local AES-256-GCM encryption.',
    icon: FileSearch,
  },
  preparing: {
    label: 'Preparing',
    sublabel: 'Generating random 256-bit key, share token, and file nonce prefix...',
    icon: Cpu,
  },
  encrypting: {
    label: 'Encrypting',
    sublabel: 'Sealing document chunks and metadata locally with Web Crypto AES-256-GCM...',
    icon: Lock,
  },
  uploading: {
    label: 'Uploading encrypted file',
    sublabel: 'Transferring authenticated ciphertext directly to private storage...',
    icon: CloudUpload,
  },
  finalizing: {
    label: 'Finalizing',
    sublabel: 'Confirming encrypted object integrity and activating share link...',
    icon: Sparkles,
  },
  completed: {
    label: 'Completed',
    sublabel: 'Encryption and upload succeeded.',
    icon: CheckCircle2,
  },
  failed: {
    label: 'Failed',
    sublabel: 'The encrypted transfer could not be completed.',
    icon: AlertCircle,
  },
};

const PIPELINE_STEPS: Array<{ key: UploadStage; label: string }> = [
  { key: 'preparing', label: 'Prepare' },
  { key: 'encrypting', label: 'Encrypt' },
  { key: 'uploading', label: 'Upload' },
  { key: 'finalizing', label: 'Finalize' },
  { key: 'completed', label: 'Done' },
];

const ORDER: Record<UploadStage, number> = {
  waiting: -1,
  preparing: 0,
  encrypting: 1,
  uploading: 2,
  finalizing: 3,
  completed: 4,
  failed: -2,
};

export const EncryptionStatus: React.FC<EncryptionStatusProps> = ({
  stage,
  encryptProgress,
  uploadProgress,
  errorMessage,
}) => {
  const info = STAGE_META[stage];
  const Icon = info.icon;
  const activeIdx = ORDER[stage];

  const isWorking =
    stage === 'preparing' ||
    stage === 'encrypting' ||
    stage === 'uploading' ||
    stage === 'finalizing';

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
        stage === 'failed'
          ? 'border-red-300 bg-red-50/90 dark:border-red-500/35 dark:bg-red-500/[0.06]'
          : stage === 'completed'
            ? 'border-emerald-300 bg-emerald-50/90 dark:border-emerald-500/35 dark:bg-emerald-500/[0.06]'
            : 'border-slate-200 bg-slate-50/90 dark:border-white/[0.08] dark:bg-[#0D1220]/70'
      }`}
      aria-live="polite"
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            stage === 'failed'
              ? 'bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400'
              : stage === 'completed'
                ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
                : 'bg-indigo-100 text-indigo-600 dark:bg-[#7C8CFF]/15 dark:text-[#7C8CFF]'
          }`}
        >
          {isWorking && (
            <motion.span
              animate={{ scale: [1, 1.32, 1], opacity: [0.6, 0, 0.6] }}
              transition={{ duration: 1.8, repeat: Infinity }}
              className="absolute inset-0 rounded-xl border border-[#7C8CFF]/50"
            />
          )}
          <Icon className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{info.label}</p>
            {stage === 'encrypting' && (
              <span className="font-mono text-xs font-semibold text-[#7C8CFF]">
                {encryptProgress}%
              </span>
            )}
            {stage === 'uploading' && (
              <span className="font-mono text-xs font-semibold text-[#A78BFA]">
                {uploadProgress}%
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            {stage === 'failed' && errorMessage ? errorMessage : info.sublabel}
          </p>
        </div>
      </div>

      {(stage === 'encrypting' || stage === 'uploading' || stage === 'finalizing') && (
        <div className="mt-4 space-y-3">
          <div>
            <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <span>Local Encryption (AES-256-GCM)</span>
              <span className="font-mono">{encryptProgress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${encryptProgress}%` }}
                transition={{ ease: 'easeOut', duration: 0.2 }}
                className="h-full rounded-full bg-gradient-to-r from-[#7C8CFF] to-[#60A5FA]"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <span>Encrypted Upload (Private Vault)</span>
              <span className="font-mono">{uploadProgress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${uploadProgress}%` }}
                transition={{ ease: 'easeOut', duration: 0.2 }}
                className="h-full rounded-full bg-gradient-to-r from-[#A78BFA] to-[#7C8CFF]"
              />
            </div>
          </div>
        </div>
      )}

      <div className="mt-4 grid grid-cols-5 gap-1.5">
        {PIPELINE_STEPS.map((step, idx) => {
          const isDone = activeIdx > idx || stage === 'completed';
          const isCurrent = activeIdx === idx;
          return (
            <div key={step.key} className="flex flex-col items-center gap-1">
              <div
                className={`h-1.5 w-full rounded-full transition-colors ${
                  stage === 'failed'
                    ? 'bg-red-500/30'
                    : isDone
                      ? 'bg-emerald-400'
                      : isCurrent
                        ? 'animate-pulse bg-[#7C8CFF]'
                        : 'bg-slate-200 dark:bg-white/10'
                }`}
              />
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
