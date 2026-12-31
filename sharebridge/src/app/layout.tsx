import type { Metadata, Viewport } from 'next';
import { Suspense, type ReactNode } from 'react';
import { AppProvider } from '@/components/app';
import { NavProgress } from '@/components/nav-progress';
import { dictionaries } from '@/lib/i18n';
import { getPrefs, getViewer } from '@/server/session';
import { isStaff, siteAddress } from '@/server/site';
import './globals.css';

// Every page depends on who is looking, so none is prepared in advance and building never opens the database.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = dictionaries[(await getPrefs()).lang];
  return {
    metadataBase: new URL(await siteAddress()),
    title: { default: `${t.app.name}: ${t.app.tagline}`, template: `%s | ${t.app.name}` },
    description: t.app.description,
    icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/icon-192.png', sizes: '192x192' }], apple: '/icon-180.png' },
    appleWebApp: { capable: true, title: t.app.name, statusBarStyle: 'default' },
    openGraph: { siteName: t.app.name, title: t.app.name, description: t.app.tagline, images: [{ url: '/share.png', width: 1200, height: 630 }] },
    // Phone numbers become links only where the interface makes them links.
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#f8faf9',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [prefs, viewer] = await Promise.all([getPrefs(), getViewer()]);
  const me = viewer && { id: viewer.id, name: viewer.name, isChild: viewer.account_type === 'child', isStaff: isStaff(viewer), isAdmin: viewer.role === 'admin' };
  // Language, theme and text size are already right in the first HTML, so nothing flashes or jumps.
  return (
    <html lang={prefs.lang} data-theme={prefs.theme} data-size={prefs.text_size} suppressHydrationWarning>
      <body>
        <AppProvider initial={prefs} me={me}>
          <Suspense><NavProgress /></Suspense>
          {children}
        </AppProvider>
      </body>
    </html>
  );
}
