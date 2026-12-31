import { UsersView } from '@/components/admin-users';
import { listUsers } from '@/server/admin';
import { staffOnly, title, type Search } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.admin.users);

export default async function Page({ searchParams }: { searchParams: Search }) {
  const viewer = await staffOnly('admin');
  const { q, type, page } = await searchParams;
  const at = Math.min(5000, Math.max(1, Number(page) || 1));
  return <UsersView {...await listUsers(viewer, { q: typeof q === 'string' ? q : '', type: typeof type === 'string' ? type : '', page: at })} page={at} />;
}
