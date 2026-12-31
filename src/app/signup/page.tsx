import { redirect } from 'next/navigation';
import { SignUpView } from '@/components/auth-views';
import { safeNext, title, type Search } from '@/server/page-helpers';
import { getViewer } from '@/server/session';

export const generateMetadata = () => title((t) => t.auth.signUp);

export default async function Page({ searchParams }: { searchParams: Search }) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) redirect(next);
  return <SignUpView next={next} />;
}
