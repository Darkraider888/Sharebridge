import { limit, readJson, route } from '@/server/http';
import { getNotificationPrefs, publicPushKey, saveNotificationPrefs, subscribe, unsubscribe } from '@/server/notify';
import { requireViewer } from '@/server/session';

export const GET = route(async () => ({ key: await publicPushKey(), prefs: await getNotificationPrefs(await requireViewer()) }));

/** Turns notifications on for this phone or computer. */
export const POST = route(async (req) => {
  const viewer = await requireViewer();
  await limit(`push:${viewer.id}`, 30, 60);
  await subscribe(viewer, await readJson(req));
});

export const PUT = route(async (req) => saveNotificationPrefs(await requireViewer(), await readJson(req)));

export const DELETE = route(async (req) => unsubscribe(await requireViewer(), (await readJson(req)).endpoint));
