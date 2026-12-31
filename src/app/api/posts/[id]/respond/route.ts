import { after } from 'next/server';
import { limit, readJson, route } from '@/server/http';
import { notifyMessage } from '@/server/notify';
import { requireViewer } from '@/server/session';
import { respondToPost } from '@/server/talk';

export const POST = route<{ id: string }>(async (req, { id }) => {
  const viewer = await requireViewer();
  await limit(`respond:${viewer.id}`, 30, 60);
  const { to, kind, ...sent } = await respondToPost(viewer, id, await readJson(req));
  after(() => notifyMessage(viewer, to, sent.conversation, kind));
  return sent;
});
