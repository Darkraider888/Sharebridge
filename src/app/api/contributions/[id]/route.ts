import { route } from '@/server/http';
import { requireViewer } from '@/server/session';
import { removeContribution } from '@/server/talk';

export const DELETE = route<{ id: string }>(async (_req, { id }) => removeContribution(await requireViewer(), id));
