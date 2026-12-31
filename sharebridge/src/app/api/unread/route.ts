import { route } from '@/server/http';
import { getViewer } from '@/server/session';
import { unreadCounts } from '@/server/talk';

export const GET = route(async () => {
  const viewer = await getViewer();
  return viewer ? unreadCounts(viewer) : { messages: 0, comments: 0 };
});
