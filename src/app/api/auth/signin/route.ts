import { readJson, route } from '@/server/http';
import { checkLogin } from '@/server/people';
import { startSession, writePrefCookies } from '@/server/session';

export const POST = route(async (req) => {
  const user = await checkLogin(await readJson(req));
  await startSession(user.id);
  // This person's saved language, theme and text size follow them to any device.
  await writePrefCookies(user.prefs);
  return { id: user.id, name: user.name, prefs: user.prefs };
});
