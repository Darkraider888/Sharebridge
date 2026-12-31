import { after } from 'next/server';
import { AppError } from '@/server/errors';
import { limit, readJson, route } from '@/server/http';
import { notifyOwner } from '@/server/notify';
import { getPost } from '@/server/posts';
import { getViewer, requireViewer } from '@/server/session';
import { addComment, listComments } from '@/server/talk';

type P = { id: string };

export const GET = route<P>(async (_req, { id }) => {
  const viewer = await getViewer();
  if (!(await getPost(id, viewer))) throw new AppError('not_found', 404);
  return { comments: await listComments(id, viewer) };
});

export const POST = route<P>(async (req, { id }) => {
  const viewer = await requireViewer();
  await limit(`comment:${viewer.id}`, 20, 10);
  const made = await addComment(viewer, id, await readJson(req));
  after(() => notifyOwner(viewer, id, 'comment'));
  return made;
});
