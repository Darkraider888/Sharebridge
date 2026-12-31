import { readJson, route } from '@/server/http';
import { changePassword } from '@/server/people';
import { requireViewer, startSession } from '@/server/session';

export const PUT = route(async (req) => {
  const viewer = await requireViewer();
  await changePassword(viewer, await readJson(req));
  await startSession(viewer.id);
});
