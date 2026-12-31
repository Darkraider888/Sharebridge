import { after } from 'next/server';
import { limit, readJson, route } from '@/server/http';
import { notifyMessage } from '@/server/notify';
import { requireViewer } from '@/server/session';
import { listConversations, sendMessage } from '@/server/talk';

export const GET = route(async () => ({ conversations: await listConversations(await requireViewer()) }));

/** The first message to someone. Later messages use the conversation's own address. */
export const POST = route(async (req) => {
  const viewer = await requireViewer();
  await limit(`message:${viewer.id}`, 60, 10);
  const { to, kind: _, ...sent } = await sendMessage(viewer, await readJson(req));
  after(() => notifyMessage(viewer, to, sent.conversation, null));
  return sent;
});
