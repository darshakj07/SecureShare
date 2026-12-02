import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#06080F',
          900: '#0C101C',
          800: '#121826',
          750: '#171F32',
          700: '#1E293B',
        },
        brand: {
          primary: '#6366F1',
          light: '#818CF8',
          violet: '#8B5CF6',
          cyan: '#22D3EE',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        glow: '0 10px 34px -10px rgba(99, 102, 241, 0.45)',
        'glow-cyan': '0 10px 34px -10px rgba(34, 211, 238, 0.35)',
        'glass-dark':
          '0 24px 60px -24px rgba(0, 0, 0, 0.8), inset 0 1px 0 0 rgba(255, 255, 255, 0.08)',
        'glass-light':
          '0 18px 42px -20px rgba(15, 23, 42, 0.12), 0 1px 2px rgba(15, 23, 42, 0.05), inset 0 1px 0 0 rgba(255, 255, 255, 1)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '200% 0' },
          '100%': { backgroundPosition: '-200% 0' },
        },
        gradientFlow: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
      },
      animation: {
        shimmer: 'shimmer 2.2s linear infinite',
        'gradient-flow': 'gradientFlow 8s ease infinite',
      },
    },
  },
  plugins: [],
};

export default config;
