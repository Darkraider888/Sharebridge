import { clientIp, limit, readJson, route } from '@/server/http';
import { db } from '@/server/db';
import { createUser } from '@/server/people';
import { getPrefs, startSession } from '@/server/session';

export const POST = route(async (req) => {
  const input = await readJson(req);
  await limit(`signup:${clientIp(req)}`, 60, 60);
  const user = await createUser(await db(), input, await getPrefs());
  await startSession(user.id);
  return user;
});
