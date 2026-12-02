import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Deliberately avoid logging sensitive user/key state
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 text-center text-slate-900 dark:bg-[#080B14] dark:text-slate-100">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold">Something went wrong</h1>
          <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
            An unexpected interface error occurred. Your local files and keys were not transmitted.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#5B6CFF] px-5 py-2.5 text-sm font-medium text-white hover:brightness-110 dark:bg-[#7C8CFF]"
          >
            <RefreshCw className="h-4 w-4" />
            Reload SecureShare
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
