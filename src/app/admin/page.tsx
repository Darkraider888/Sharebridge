import { AdminView } from '@/components/admin-views';
import { adminStats } from '@/server/admin';
import { staffCounts } from '@/server/inbox';
import { staffOnly, title } from '@/server/page-helpers';
import { getSite } from '@/server/site';

export const generateMetadata = () => title((t) => t.admin.title);

export default async function Page() {
  const viewer = await staffOnly();
  const [counts, stats, site] = await Promise.all([staffCounts(viewer), viewer.role === 'admin' ? adminStats(viewer) : null, getSite()]);
  return <AdminView counts={counts} stats={stats} needsDetails={!site.operator} />;
}
