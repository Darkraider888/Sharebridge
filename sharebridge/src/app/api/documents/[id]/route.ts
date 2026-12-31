import { readJson, route } from '@/server/http';
import { removeDocument, setDocumentPublished } from '@/server/people';
import { requireViewer } from '@/server/session';

type P = { id: string };

export const PATCH = route<P>(async (req, { id }) => setDocumentPublished(await requireViewer(), id, (await readJson(req)).published === true));
export const DELETE = route<P>(async (_req, { id }) => {
  const viewer = await requireViewer();
  await removeDocument(viewer.id, id, viewer.role === 'admin');
});
