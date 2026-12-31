import { TeamView } from '@/components/admin-views';
import { listStaff } from '@/server/inbox';
import { staffOnly, title } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.admin.team);

export default async function Page() {
  return <TeamView staff={await listStaff(await staffOnly('admin'))} />;
}
