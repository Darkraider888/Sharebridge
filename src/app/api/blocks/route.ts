import { readJson, route } from '@/server/http';
import { requireViewer } from '@/server/session';
import { setBlocked } from '@/server/talk';

export const PUT = route(async (req) => {
  const input = await readJson(req);
  return setBlocked(await requireViewer(), String(input.user ?? ''), input.blocked === true);
});
