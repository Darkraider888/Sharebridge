'use client';

import Link from 'next/link';
import { useApp } from './app';
import { Logo } from './logo';

export function NotFoundView() {
  const { t } = useApp();
  return (
    <main className="page grid min-h-dvh place-content-center justify-items-center gap-3 text-center">
      <Logo size={88} />
      <h1 className="text-[1.5rem]">{t.states.notFoundTitle}</h1>
      <p>{t.states.notFound}</p>
      <Link href="/" className="btn btn-main mt-3">{t.common.home}</Link>
    </main>
  );
}
