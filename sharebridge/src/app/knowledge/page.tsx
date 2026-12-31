import { KnowledgeView } from '@/components/module-views';
import { title } from '@/server/page-helpers';
import { listPosts } from '@/server/posts';
import { getViewer } from '@/server/session';

export const generateMetadata = () => title((t) => t.modules.knowledge.name);

export default async function Page() {
  const { posts } = await listPosts({ kinds: ['learn', 'teach'], size: 6 }, await getViewer());
  return <KnowledgeView posts={posts} />;
}
