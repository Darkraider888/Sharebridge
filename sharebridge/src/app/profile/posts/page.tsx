import { MyPostsView } from '@/components/profile-views';
import { KINDS } from '@/lib/constants';
import { signedIn, title } from '@/server/page-helpers';
import { listPosts, newCommentCounts } from '@/server/posts';

export const generateMetadata = () => title((t) => t.profile.posts);

export default async function Page() {
  const viewer = await signedIn('/profile/posts');
  const [{ posts }, fresh] = await Promise.all([
    listPosts({ kinds: [...KINDS], owner: viewer.id, includeClosed: true, size: 200 }, viewer), newCommentCounts(viewer.id),
  ]);
  return <MyPostsView posts={posts} fresh={Object.fromEntries(fresh)} />;
}
