import { deleteUser, saveUser, suspendUser } from '@/server/admin';
import { readJson, route } from '@/server/http';
import { requireViewer } from '@/server/session';

type P = { id: string };

export const PUT = route<P>(async (req, { id }) => saveUser(await requireViewer(), id, await readJson(req)));
export const PATCH = route<P>(async (req, { id }) => suspendUser(await requireViewer(), id, (await readJson(req)).suspended === true));
export const DELETE = route<P>(async (_req, { id }) => deleteUser(await requireViewer(), id));
