import { readJson, route } from '@/server/http';
import { linkForRequest, setHandled } from '@/server/inbox';
import { requireViewer } from '@/server/session';

type P = { id: string };

export const PUT = route<P>(async (req, { id }) => setHandled(await requireViewer(), id, (await readJson(req)).handled === true));

/** Creates the private link for someone who forgot their password. */
export const POST = route<P>(async (_req, { id }) => linkForRequest(await requireViewer(), id));
