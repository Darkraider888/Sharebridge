import { NewUserView } from '@/components/admin-users';
import { staffOnly, title } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.admin.addUser);

export default async function Page() {
  await staffOnly('admin');
  return <NewUserView />;
}
