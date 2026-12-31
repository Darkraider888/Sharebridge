import { readJson, route } from '@/server/http';
import { deleteAccount, updateProfile } from '@/server/people';
import { endSession, requireViewer } from '@/server/session';

export const PUT = route(async (req) => updateProfile(await requireViewer(), await readJson(req)));

export const DELETE = route(async (req) => {
  await deleteAccount(await requireViewer(), await readJson(req));
  await endSession();
});
