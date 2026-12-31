import { InboxAdminView } from '@/components/admin-views';
import { listInbox } from '@/server/inbox';
import { staffOnly, title } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.admin.inbox);

export default async function Page() {
  const viewer = await staffOnly();
  const [open, handled] = await Promise.all([listInbox(viewer, 'open'), listInbox(viewer, 'handled')]);
  return <InboxAdminView open={open} handled={handled} />;
}
