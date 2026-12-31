import { SecondHomeView } from '@/components/module-views';
import { title } from '@/server/page-helpers';
import { listPosts } from '@/server/posts';
import { getViewer } from '@/server/session';

export const generateMetadata = () => title((t) => t.modules.home.name);

export default async function Page() {
  const { posts } = await listPosts({ kinds: ['need', 'give'], size: 6 }, await getViewer());
  return <SecondHomeView posts={posts} />;
}
