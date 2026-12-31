import { after } from 'next/server';
import { limit, readJson, route } from '@/server/http';
import { notifyMessage } from '@/server/notify';
import { requireViewer } from '@/server/session';
import { readConversation, replyTo } from '@/server/talk';

type P = { id: string };

export const GET = route<P>(async (req, { id }) =>
  readConversation(await requireViewer(), id, Math.max(0, Number(req.nextUrl.searchParams.get('after')) || 0)));

export const POST = route<P>(async (req, { id }) => {
  const viewer = await requireViewer();
  await limit(`message:${viewer.id}`, 60, 10);
  const { to, kind: _, ...sent } = await replyTo(viewer, id, await readJson(req));
  after(() => notifyMessage(viewer, to, sent.conversation, null));
  return sent;
});
