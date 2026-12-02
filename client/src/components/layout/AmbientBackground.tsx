import React from 'react';
import { motion } from 'framer-motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export const AmbientBackground: React.FC = () => {
  const reducedMotion = useReducedMotion();

  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
    >
      {/* Architectural dot matrix */}
      <div
        className="absolute inset-0 text-slate-900 opacity-[0.06] dark:text-slate-100 dark:opacity-[0.08]"
        style={{
          backgroundImage: 'radial-gradient(currentColor 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* Top spotlight radial wash */}
      <div className="absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,rgba(99,102,241,0.14),transparent_70%)] dark:bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,rgba(99,102,241,0.24),transparent_70%)]" />

      {/* Subtle ambient motion orbs */}
      <motion.div
        animate={
          reducedMotion
            ? undefined
            : { x: [0, 24, -18, 0], y: [0, -20, 16, 0], scale: [1, 1.04, 0.98, 1] }
        }
        transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -left-28 top-12 h-[26rem] w-[26rem] rounded-full bg-indigo-400/15 blur-[130px] dark:bg-indigo-500/15"
      />
      <motion.div
        animate={
          reducedMotion
            ? undefined
            : { x: [0, -28, 16, 0], y: [0, 22, -16, 0], scale: [1, 0.96, 1.05, 1] }
        }
        transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -right-28 top-1/3 h-[26rem] w-[26rem] rounded-full bg-cyan-400/15 blur-[130px] dark:bg-cyan-500/12"
      />
    </div>
  );
};
