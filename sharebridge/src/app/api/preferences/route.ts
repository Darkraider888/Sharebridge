import { LANGS, TEXT_SIZES, THEMES } from '@/lib/constants';
import { Check } from '@/lib/validation';
import { invalid } from '@/server/errors';
import { readJson, route } from '@/server/http';
import { savePrefs } from '@/server/people';
import { getViewer, writePrefCookies } from '@/server/session';

export const PUT = route(async (req) => {
  const c = new Check(await readJson(req));
  const prefs = { lang: c.pick('lang', LANGS), theme: c.pick('theme', THEMES), text_size: c.pick('text_size', TEXT_SIZES) };
  if (!c.ok) throw invalid(c.errors);
  await writePrefCookies(prefs);
  const viewer = await getViewer();
  if (viewer) await savePrefs(viewer.id, prefs);
});
