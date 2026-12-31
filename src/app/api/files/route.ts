import { db } from '@/server/db';
import { invalid } from '@/server/errors';
import { readUpload, storeFile } from '@/server/files';
import { limit, route } from '@/server/http';
import { requireViewer } from '@/server/session';

/** Profile and item photos. Certificates have their own route because they need recorded consent. */
export const POST = route(async (req) => {
  const viewer = await requireViewer();
  await limit(`upload:${viewer.id}`, 40, 60);
  const { form, bytes } = await readUpload(req);
  const purpose = form.get('purpose');
  if (purpose !== 'avatar' && purpose !== 'item') throw invalid({ purpose: 'choose_one' });
  return { id: await storeFile(await db(), viewer.id, purpose, bytes) };
});
