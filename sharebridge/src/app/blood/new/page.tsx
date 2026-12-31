import { NewPost } from '@/components/post-page';
import { postingAs, signedIn, title, type Search } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.blood.need);

export default async function Page({ searchParams }: { searchParams: Search }) {
  const viewer = await signedIn('/blood/new');
  const { home, forName, owner } = await postingAs(viewer, searchParams);
  return <NewPost kind="blood" home={home} owner={owner} forName={forName} />;
}
