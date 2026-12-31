import { after } from 'next/server';
import { clientIp, limit, readJson, route } from '@/server/http';
import { notifyStaff } from '@/server/notify';
import { askForReset } from '@/server/recovery';
import { getPrefs } from '@/server/session';

export const POST = route(async (req) => {
  await limit(`forgot:${clientIp(req)}`, 6, 60);
  const answer = await askForReset(await readJson(req), (await getPrefs()).lang);
  if (answer.by === 'team') after(() => notifyStaff('inbox'));
  return answer;
});
