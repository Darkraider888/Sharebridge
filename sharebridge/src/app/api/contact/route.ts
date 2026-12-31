import { after } from 'next/server';
import { clientIp, limit, readJson, route } from '@/server/http';
import { writeToTeam } from '@/server/inbox';
import { notifyStaff } from '@/server/notify';
import { getViewer } from '@/server/session';

export const POST = route(async (req) => {
  const viewer = await getViewer();
  await limit(`contact:${viewer?.id ?? clientIp(req)}`, 6, 60);
  await writeToTeam(viewer, await readJson(req));
  after(() => notifyStaff('inbox'));
});
