'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useApp } from './app';

/** On a slow connection, shows at once that a tap was noticed and the next page is on its way. */
export function NavProgress() {
  const { t } = useApp();
  const path = usePathname();
  const query = useSearchParams().toString();
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => { clearTimeout(timer.current); setBusy(false); }, [path, query]);
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link || link.target || link.origin !== location.origin) return;
      if (link.pathname === location.pathname && link.search === location.search) return;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setBusy(true);
        timer.current = setTimeout(() => setBusy(false), 20_000);
      }, 200);
    };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, []);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-0 z-50 flex flex-col items-center">
      {busy && <><div className="stitch pulse w-full" /><p className="sheet mt-2 rounded-full bg-ink px-5 py-1.5 font-semibold text-bg shadow-lg">{t.common.loading}</p></>}
    </div>
  );
}
