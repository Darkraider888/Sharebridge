import { saveUserEducator } from '@/server/admin';
import { readJson, route } from '@/server/http';
import { requireViewer } from '@/server/session';

export const PUT = route<{ id: string }>(async (req, { id }) => saveUserEducator(await requireViewer(), id, await readJson(req)));
