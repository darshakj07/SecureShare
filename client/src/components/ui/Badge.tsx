import React from 'react';

type BadgeVariant = 'brand' | 'success' | 'warning' | 'error' | 'neutral';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const styles: Record<BadgeVariant, string> = {
  brand: 'bg-[#7C8CFF]/15 text-[#5263F3] dark:text-[#A5B4FC] border border-[#7C8CFF]/30',
  success: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30',
  warning: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30',
  error: 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30',
  neutral:
    'bg-slate-200/80 text-slate-700 dark:bg-white/[0.07] dark:text-slate-300 border border-slate-300/60 dark:border-white/10',
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'brand',
  children,
  className = '',
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tracking-wide ${styles[variant]} ${className}`}
  >
    {children}
  </span>
);
