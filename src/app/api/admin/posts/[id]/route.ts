import { hidePost } from '@/server/admin';
import { readJson, route } from '@/server/http';
import { requireViewer } from '@/server/session';

export const PATCH = route<{ id: string }>(async (req, { id }) => hidePost(await requireViewer(), id, (await readJson(req)).hidden === true));
