import { HomeView } from '@/components/home-view';
import { getViewer } from '@/server/session';
import { unreadCounts } from '@/server/talk';

export default async function Home() {
  const viewer = await getViewer();
  const unread = viewer ? await unreadCounts(viewer) : null;
  return <HomeView unread={unread ? unread.messages + unread.comments : 0} />;
}
