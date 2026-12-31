import { ModerationView } from '@/components/moderation-view';
import { listReports } from '@/server/moderation';
import { staffOnly, title } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.admin.reports);

export default async function Page() {
  const viewer = await staffOnly();
  const [open, handled] = await Promise.all([listReports(viewer, 'open'), listReports(viewer, 'handled')]);
  return <ModerationView open={open} handled={handled} />;
}
