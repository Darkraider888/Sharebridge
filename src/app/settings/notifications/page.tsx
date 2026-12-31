import { NotificationsView } from '@/components/notifications-view';
import { getNotificationPrefs, publicPushKey } from '@/server/notify';
import { title } from '@/server/page-helpers';
import { getViewer } from '@/server/session';

export const generateMetadata = () => title((t) => t.notify.title);

export default async function Page() {
  const viewer = await getViewer();
  return <NotificationsView pushKey={await publicPushKey()} prefs={viewer && (await getNotificationPrefs(viewer))} />;
}
