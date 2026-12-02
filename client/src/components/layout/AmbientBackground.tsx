import React from 'react';
import { motion } from 'framer-motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const PARTICLES = [
  { top: '12%', left: '14%', size: 4, delay: 0, duration: 9 },
  { top: '28%', left: '82%', size: 5, delay: 1.4, duration: 11 },
  { top: '55%', left: '22%', size: 3, delay: 2.2, duration: 8 },
  { top: '72%', left: '76%', size: 4, delay: 0.7, duration: 10 },
  { top: '18%', left: '54%', size: 3, delay: 3.1, duration: 12 },
  { top: '84%', left: '38%', size: 5, delay: 1.9, duration: 9.5 },
];

export const AmbientBackground: React.FC = () => {
  const reducedMotion = useReducedMotion();

  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 text-slate-900 opacity-[0.03] dark:text-white dark:opacity-[0.055]"
        style={{
          backgroundImage:
            'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      <motion.div
        animate={
          reducedMotion
            ? undefined
            : { x: [0, 28, -16, 0], y: [0, -24, 18, 0], scale: [1, 1.06, 0.98, 1] }
        }
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -left-24 -top-24 h-[28rem] w-[28rem] rounded-full bg-indigo-400/15 blur-[130px] dark:bg-[#7C8CFF]/20 sm:h-[34rem] sm:w-[34rem]"
      />
      <motion.div
        animate={
          reducedMotion
            ? undefined
            : { x: [0, -32, 20, 0], y: [0, 26, -18, 0], scale: [1, 0.95, 1.05, 1] }
        }
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -right-24 top-1/4 h-[26rem] w-[26rem] rounded-full bg-violet-400/15 blur-[130px] dark:bg-[#A78BFA]/18 sm:h-[32rem] sm:w-[32rem]"
      />
      <div className="absolute bottom-[-12rem] left-1/4 h-[24rem] w-[30rem] rounded-full bg-sky-300/15 blur-[140px] dark:bg-sky-500/10" />

      {!reducedMotion &&
        PARTICLES.map((p, idx) => (
          <motion.span
            key={idx}
            style={{ top: p.top, left: p.left, width: p.size, height: p.size }}
            animate={{ y: [0, -22, 0], opacity: [0.2, 0.65, 0.2] }}
            transition={{
              duration: p.duration,
              delay: p.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="absolute rounded-full bg-[#7C8CFF] shadow-[0_0_12px_rgba(124,140,255,0.85)]"
          />
        ))}
    </div>
  );
};
