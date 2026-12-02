import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { Loader2 } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-[#5B6CFF] via-[#6D6BFF] to-[#8B5CF6] dark:from-[#7C8CFF] dark:via-[#8B7CFF] dark:to-[#A78BFA] text-white shadow-[0_10px_28px_-8px_rgba(99,102,241,0.5)] dark:shadow-glow hover:brightness-110 border border-indigo-400/30 dark:border-white/15',
  secondary:
    'bg-slate-100 text-slate-900 hover:bg-slate-200/80 border border-slate-200/90 dark:bg-[#161D2D] dark:text-slate-100 dark:hover:bg-[#1E293B] dark:border-white/10',
  outline:
    'bg-white/70 text-slate-900 border border-slate-300 hover:bg-slate-100/90 dark:bg-transparent dark:text-slate-100 dark:border-white/15 dark:hover:bg-white/5',
  ghost:
    'bg-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white',
  danger:
    'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30 dark:hover:bg-red-500/25',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] px-3.5 text-xs gap-1.5 rounded-xl',
  md: 'min-h-[44px] px-5 text-sm gap-2 rounded-xl',
  lg: 'min-h-[48px] px-6 text-sm sm:text-base gap-2.5 rounded-2xl',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      className = '',
      disabled,
      children,
      ...rest
    },
    ref
  ) => {
    const isDisabled = disabled || isLoading;
    return (
      <motion.button
        ref={ref}
        whileHover={isDisabled ? undefined : { y: -1, scale: 1.01 }}
        whileTap={isDisabled ? undefined : { scale: 0.985 }}
        transition={{ type: 'spring', stiffness: 450, damping: 28 }}
        disabled={isDisabled}
        className={`inline-flex items-center justify-center font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C8CFF] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#080B14] disabled:cursor-not-allowed disabled:opacity-55 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
        {...rest}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          leftIcon && <span className="shrink-0">{leftIcon}</span>
        )}
        <span>{children}</span>
        {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
      </motion.button>
    );
  }
);

Button.displayName = 'Button';
