import { after } from 'next/server';
import { limit, readJson, route } from '@/server/http';
import { notifyOwner } from '@/server/notify';
import { requireViewer } from '@/server/session';
import { addContribution } from '@/server/talk';

export const POST = route<{ id: string }>(async (req, { id }) => {
  const viewer = await requireViewer();
  await limit(`contribute:${viewer.id}`, 20, 60);
  const made = await addContribution(viewer, id, await readJson(req));
  after(() => notifyOwner(viewer, id, 'contribution'));
  return made;
});
