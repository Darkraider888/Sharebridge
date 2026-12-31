import { after } from 'next/server';
import { limit, readJson, route } from '@/server/http';
import { addReport, listReports } from '@/server/moderation';
import { notifyStaff } from '@/server/notify';
import { requireViewer } from '@/server/session';

export const GET = route(async () => ({ reports: await listReports(await requireViewer(), 'open') }));

export const POST = route(async (req) => {
  const viewer = await requireViewer();
  await limit(`report:${viewer.id}`, 15, 60);
  await addReport(viewer, await readJson(req));
  after(() => notifyStaff('report'));
});
