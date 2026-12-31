import { PolicyView } from '@/components/info-views';
import { title } from '@/server/page-helpers';
import { getSite } from '@/server/site';

export const generateMetadata = () => title((t) => t.settings.pages.privacy[0]);

export default async function Page() {
  return <PolicyView which="privacy" site={await getSite()} />;
}
