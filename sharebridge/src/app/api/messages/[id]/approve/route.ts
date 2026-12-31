import { readJson, route } from '@/server/http';
import { requireViewer } from '@/server/session';
import { approveContact } from '@/server/talk';

export const POST = route<{ id: string }>(async (req, { id }) => approveContact(await requireViewer(), id, await readJson(req)));
