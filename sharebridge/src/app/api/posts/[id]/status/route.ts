import { readJson, route } from '@/server/http';
import { setStatus } from '@/server/posts';
import { requireViewer } from '@/server/session';

export const PUT = route<{ id: string }>(async (req, { id }) => setStatus(await requireViewer(), id, (await readJson(req)).status));
