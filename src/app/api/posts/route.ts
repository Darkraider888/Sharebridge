import { after } from 'next/server';
import { KINDS, type Kind } from '@/lib/constants';
import { invalid } from '@/server/errors';
import { limit, readJson, route } from '@/server/http';
import { notifyBloodRequest } from '@/server/notify';
import { createPost, listPosts } from '@/server/posts';
import { getViewer, requireViewer } from '@/server/session';
import { upkeep } from '@/server/site';

export const GET = route(async (req) => {
  const q = req.nextUrl.searchParams;
  const kinds = q.getAll('kind').filter((k): k is Kind => (KINDS as readonly string[]).includes(k));
  if (!kinds.length) throw invalid({ kind: 'choose_one' });
  return listPosts({
    kinds, q: q.get('q') || undefined, group: q.get('group') || undefined, district: q.get('district') || undefined, category: q.get('category') || undefined,
    page: Math.min(500, Math.max(1, Number(q.get('page')) || 1)),
  }, await getViewer());
});

export const POST = route(async (req) => {
  const viewer = await requireViewer();
  const input = await readJson(req);
  if (!(KINDS as readonly unknown[]).includes(input.kind)) throw invalid({ kind: 'choose_one' });
  await limit(`post:${viewer.id}`, 30, 60);
  const made = await createPost(viewer, input.kind as Kind, input);
  after(async () => {
    if (made.kind === 'blood') await notifyBloodRequest(made.id);
    await upkeep();
  });
  return made;
});
