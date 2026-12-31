import { ContactView } from '@/components/info-views';
import { title } from '@/server/page-helpers';
import { getSite } from '@/server/site';

export const generateMetadata = () => title((t) => t.settings.pages.contact[0]);

export default async function Page() {
  return <ContactView site={await getSite()} />;
}
