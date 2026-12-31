import { SiteView } from '@/components/admin-views';
import { staffOnly, title } from '@/server/page-helpers';
import { getSite } from '@/server/site';

export const generateMetadata = () => title((t) => t.admin.site);

export default async function Page() {
  await staffOnly('admin');
  return <SiteView site={await getSite()} />;
}
