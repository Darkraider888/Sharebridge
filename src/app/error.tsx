'use client';

import Link from 'next/link';
import { useApp } from '@/components/app';
import { Logo } from '@/components/logo';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useApp();
  return (
    <main className="page grid min-h-dvh place-content-center justify-items-center gap-3 text-center">
      <Logo size={88} />
      <h1 className="text-[1.5rem]">{t.states.errorTitle}</h1>
      <p>{t.states.error}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-3">
        <button type="button" className="btn btn-main" onClick={reset}>{t.states.retry}</button>
        <Link href="/" className="btn btn-soft">{t.common.home}</Link>
      </div>
    </main>
  );
}
