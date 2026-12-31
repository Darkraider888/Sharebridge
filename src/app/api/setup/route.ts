import { clientIp, limit, readJson, route } from '@/server/http';
import { getPrefs, startSession } from '@/server/session';
import { createAdmin } from '@/server/site';

export const POST = route(async (req) => {
  await limit(`setup:${clientIp(req)}`, 20, 60);
  const user = await createAdmin(await readJson(req), await getPrefs());
  await startSession(user.id);
  return user;
});
