import { readUpload } from '@/server/files';
import { limit, route } from '@/server/http';
import { addDocument } from '@/server/people';
import { requireViewer } from '@/server/session';

export const POST = route(async (req) => {
  const viewer = await requireViewer();
  await limit(`upload:${viewer.id}`, 40, 60);
  const { form, bytes } = await readUpload(req);
  return addDocument(viewer, form, bytes);
});
