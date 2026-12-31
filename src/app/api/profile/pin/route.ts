import { readJson, route } from '@/server/http';
import { changePin } from '@/server/people';
import { requireViewer } from '@/server/session';

export const PUT = route(async (req) => changePin(await requireViewer(), await readJson(req)));
