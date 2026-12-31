import { notFound } from 'next/navigation';
import { UserView } from '@/components/admin-users';
import { KINDS } from '@/lib/constants';
import { getUser } from '@/server/admin';
import { staffOnly, title, type Params } from '@/server/page-helpers';
import { getEducator, listDocuments } from '@/server/people';
import { listPosts } from '@/server/posts';

export const generateMetadata = () => title((t) => t.admin.details);

export default async function Page({ params }: { params: Params }) {
  const viewer = await staffOnly('admin');
  const { id } = await params;
  const user = await getUser(viewer, id);
  if (!user) notFound();
  const [educator, documents, { posts }] = await Promise.all([
    getEducator(id), listDocuments(id, false), listPosts({ kinds: [...KINDS], owner: id, all: true, size: 100 }, viewer),
  ]);
  return <UserView key={`${id}-${user.account_type}-${user.photo_id}`} user={user} educator={educator} documents={documents} posts={posts} />;
}
