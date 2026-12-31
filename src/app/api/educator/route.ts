import { readJson, route } from '@/server/http';
import { saveEducator } from '@/server/people';
import { requireViewer } from '@/server/session';

export const PUT = route(async (req) => saveEducator(await requireViewer(), await readJson(req)));
