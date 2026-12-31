import { limit, readJson, route } from '@/server/http';
import { addUser } from '@/server/admin';
import { getPrefs, requireViewer } from '@/server/session';

export const POST = route(async (req) => {
  const viewer = await requireViewer();
  await limit(`admin-add:${viewer.id}`, 200, 60);
  return addUser(viewer, await readJson(req), await getPrefs());
});
