import { NeedCertificate, NewPost } from '@/components/post-page';
import { postingAs, signedIn, title, type Search } from '@/server/page-helpers';
import { hasAcademicCertificate } from '@/server/people';

export const generateMetadata = () => title((t) => t.edu.offerTitle);

export default async function Page({ searchParams }: { searchParams: Search }) {
  const viewer = await signedIn('/knowledge/teach/new');
  const { home, forName, owner } = await postingAs(viewer, searchParams);
  if (viewer.account_type === 'child' || !(await hasAcademicCertificate(owner || viewer.id))) return <NeedCertificate forName={forName} />;
  return <NewPost kind="teach" home={home} owner={owner} forName={forName} />;
}
