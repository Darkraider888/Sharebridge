import { PolicyView } from '@/components/info-views';
import { title } from '@/server/page-helpers';
import { getSite } from '@/server/site';

export const generateMetadata = () => title((t) => t.settings.pages.terms[0]);

export default async function Page() {
  return <PolicyView which="terms" site={await getSite()} />;
}
