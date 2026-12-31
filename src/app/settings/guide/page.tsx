import { GuideView } from '@/components/info-views';
import { title } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.settings.pages.guide[0]);

export default function Page() {
  return <GuideView />;
}
