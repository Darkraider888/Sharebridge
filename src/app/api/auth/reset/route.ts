import { clientIp, limit, readJson, route } from '@/server/http';
import { redeemResetLink } from '@/server/recovery';
import { startSession } from '@/server/session';

export const POST = route(async (req) => {
  await limit(`reset:${clientIp(req)}`, 20, 60);
  await startSession(await redeemResetLink(await readJson(req)));
});
