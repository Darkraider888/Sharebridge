import { limit, readJson, route } from '@/server/http';
import { setModerator } from '@/server/inbox';
import { requireViewer } from '@/server/session';

export const PUT = route(async (req) => {
  const viewer = await requireViewer();
  await limit(`team:${viewer.id}`, 30, 60);
  await setModerator(viewer, await readJson(req));
});
