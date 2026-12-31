import { readJson, route } from '@/server/http';
import { requireViewer } from '@/server/session';
import { requireAdmin, saveSite } from '@/server/site';

export const PUT = route(async (req) => {
  requireAdmin(await requireViewer());
  await saveSite(await readJson(req));
});
