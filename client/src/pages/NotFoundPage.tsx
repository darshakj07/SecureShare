import React from 'react';
import { Link } from 'react-router-dom';
import { Home, ShieldAlert, Upload } from 'lucide-react';
import { PageTransition } from '@/components/layout/PageTransition';
import { Button } from '@/components/ui/Button';

export const NotFoundPage: React.FC = () => (
  <PageTransition>
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#7C8CFF]/15 text-[#7C8CFF]">
        <ShieldAlert className="h-8 w-8" />
      </div>
      <h1 className="mt-6 font-display text-3xl font-bold text-slate-950 dark:text-white">
        Page Not Found
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        The route you requested doesn&apos;t exist. If you were trying to open a shared document,
        make sure your link starts with <code className="font-mono">/share/</code>.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link to="/">
          <Button variant="secondary" leftIcon={<Home className="h-4 w-4" />}>
            Go Home
          </Button>
        </Link>
        <Link to="/upload">
          <Button leftIcon={<Upload className="h-4 w-4" />}>Upload a File</Button>
        </Link>
      </div>
    </div>
  </PageTransition>
);
