import { redirect } from 'next/navigation';
import { SignInView } from '@/components/auth-views';
import { safeNext, title, type Search } from '@/server/page-helpers';
import { db } from '@/server/db';
import { demoAccounts } from '@/server/seed';
import { getViewer } from '@/server/session';

export const generateMetadata = () => title((t) => t.auth.signIn);

export default async function Page({ searchParams }: { searchParams: Search }) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) redirect(next);
  return <SignInView next={next} demo={await demoAccounts(await db())} />;
}
