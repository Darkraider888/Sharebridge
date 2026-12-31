import type { Metadata } from 'next';
import { ResetView } from '@/components/recovery-views';
import { title, type Search } from '@/server/page-helpers';
import { resetLinkWorks } from '@/server/recovery';

export async function generateMetadata(): Promise<Metadata> {
  return { ...(await title((t) => t.recovery.newTitle)), robots: { index: false }, referrer: 'no-referrer' };
}

export default async function Page({ searchParams }: { searchParams: Search }) {
  const { token } = await searchParams;
  return <ResetView token={typeof token === 'string' && (await resetLinkWorks(token)) ? token : null} />;
}
