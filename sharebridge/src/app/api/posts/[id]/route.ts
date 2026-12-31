import { AppError } from '@/server/errors';
import { limit, readJson, route } from '@/server/http';
import { getPost, removePost, updatePost } from '@/server/posts';
import { getViewer, requireViewer } from '@/server/session';

type P = { id: string };

export const GET = route<P>(async (_req, { id }) => {
  const post = await getPost(id, await getViewer());
  if (!post) throw new AppError('not_found', 404);
  return post;
});

export const PUT = route<P>(async (req, { id }) => {
  const viewer = await requireViewer();
  await limit(`edit:${viewer.id}`, 60, 60);
  return updatePost(viewer, id, await readJson(req));
});

export const DELETE = route<P>(async (_req, { id }) => removePost(await requireViewer(), id));
