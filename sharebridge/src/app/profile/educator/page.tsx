import { redirect } from 'next/navigation';
import { EducatorView } from '@/components/educator-view';
import { signedIn, title, type Search } from '@/server/page-helpers';
import { getEducator, listDocuments } from '@/server/people';

export const generateMetadata = () => title((t) => t.educator.title);

export default async function Page({ searchParams }: { searchParams: Search }) {
  const viewer = await signedIn('/profile/educator');
  if (viewer.account_type === 'child') redirect('/profile');
  const [educator, documents] = await Promise.all([getEducator(viewer.id), listDocuments(viewer.id, false)]);
  return <EducatorView educator={educator} documents={documents} fromOffer={(await searchParams).from === 'offer'} />;
}
