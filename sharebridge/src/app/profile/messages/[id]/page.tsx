import { notFound } from 'next/navigation';
import { ChatView } from '@/components/message-views';
import { AppError } from '@/server/errors';
import { loadAbout, signedIn, title, type Params, type Search } from '@/server/page-helpers';
import { readConversation } from '@/server/talk';

export const generateMetadata = () => title((t) => t.messages.title);

export default async function Page({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { id } = await params;
  const viewer = await signedIn(`/profile/messages/${id}`);
  const data = await readConversation(viewer, id).catch((e: unknown) => {
    if (e instanceof AppError) notFound();
    throw e;
  });
  return <ChatView key={id} data={data} other={data.other} about={await loadAbout((await searchParams).post)} />;
}
