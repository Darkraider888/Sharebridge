import { NewPost } from '@/components/post-page';
import { loadLinked, postingAs, signedIn, title, type Search } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.item.needTitle);

export default async function Page({ searchParams }: { searchParams: Search }) {
  const linkedId = (await searchParams).for;
  const viewer = await signedIn('/secondhome/need/new' + (typeof linkedId === 'string' ? `?for=${encodeURIComponent(linkedId)}` : ''));
  const { home, forName, owner } = await postingAs(viewer, searchParams);
  return <NewPost kind="need" home={home} owner={owner} forName={forName} linked={await loadLinked(linkedId, viewer)} />;
}
