import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PublicProfileView } from '@/components/profile-views';
import { KINDS } from '@/lib/constants';
import type { Params } from '@/server/page-helpers';
import { getPublicProfile } from '@/server/people';
import { listPosts } from '@/server/posts';
import { getViewer } from '@/server/session';
import { isStaff } from '@/server/site';

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const data = await getPublicProfile((await params).id);
  return { title: data && !data.suspended ? data.person.name : undefined, robots: { index: false } };
}

export default async function Page({ params }: { params: Params }) {
  const { id } = await params;
  const viewer = await getViewer();
  const data = await getPublicProfile(id);
  if (!data || (data.suspended && !isStaff(viewer))) notFound();
  // Asked for as a guest, so people see on their own page exactly what others see.
  const { posts } = await listPosts({ kinds: [...KINDS], owner: id, size: 30 }, null);
  return <PublicProfileView data={data} posts={posts} isMe={viewer?.id === id} />;
}
