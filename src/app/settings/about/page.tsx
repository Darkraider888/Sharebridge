import { AboutView } from '@/components/info-views';
import { title } from '@/server/page-helpers';
import { getSite } from '@/server/site';

export const generateMetadata = () => title((t) => t.settings.pages.about[0]);

export default async function Page() {
  return <AboutView site={await getSite()} />;
}
