import { readJson, route } from '@/server/http';
import { handleReport } from '@/server/moderation';
import { requireViewer } from '@/server/session';

export const PUT = route<{ id: string }>(async (req, { id }) => handleReport(await requireViewer(), id, (await readJson(req)).action));
