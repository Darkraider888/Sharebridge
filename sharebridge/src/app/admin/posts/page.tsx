import { PostsAdminView } from '@/components/admin-users';
import { KINDS, type Kind } from '@/lib/constants';
import { staffOnly, title, type Search } from '@/server/page-helpers';
import { listPosts } from '@/server/posts';

export const generateMetadata = () => title((t) => t.admin.posts);

export default async function Page({ searchParams }: { searchParams: Search }) {
  const viewer = await staffOnly('admin');
  const { q, kind, page } = await searchParams;
  const at = Math.min(5000, Math.max(1, Number(page) || 1));
  const kinds = KINDS.filter((k): k is Kind => k === kind);
  return <PostsAdminView {...await listPosts({ kinds: kinds.length ? kinds : [...KINDS], q: typeof q === 'string' ? q : '', all: true, page: at }, viewer)} page={at} />;
}
