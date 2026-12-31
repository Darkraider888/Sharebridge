import { notFound, redirect } from 'next/navigation';
import { ChatView } from '@/components/message-views';
import { loadAbout, signedIn, title, type Params, type Search } from '@/server/page-helpers';
import { getPublicProfile } from '@/server/people';
import { findConversation } from '@/server/talk';

export const generateMetadata = () => title((t) => t.messages.title);

/** Continues the existing conversation with a person, or opens an empty one. */
export default async function Page({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { id } = await params;
  const post = (await searchParams).post;
  const query = typeof post === 'string' ? `?post=${encodeURIComponent(post)}` : '';
  const viewer = await signedIn(`/profile/messages/with/${id}${query}`);
  if (id === viewer.id) redirect('/profile/messages');
  const existing = await findConversation(viewer, id);
  if (existing) redirect(`/profile/messages/${existing}${query}`);
  const other = await getPublicProfile(id);
  if (!other || other.suspended) notFound();
  return <ChatView data={null} other={other.person} about={await loadAbout(post)} />;
}
