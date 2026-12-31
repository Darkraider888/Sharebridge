import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SetupView } from '@/components/recovery-views';
import { title, type Search } from '@/server/page-helpers';
import { setupAllowed } from '@/server/site';

export async function generateMetadata(): Promise<Metadata> {
  return { ...(await title((t) => t.setup.title)), robots: { index: false }, referrer: 'no-referrer' };
}

/** Works once, with the private link from the terminal. After that this page does not exist. */
export default async function Page({ searchParams }: { searchParams: Search }) {
  const { code } = await searchParams;
  if (typeof code !== 'string' || !(await setupAllowed(code))) notFound();
  return <SetupView code={code} />;
}
