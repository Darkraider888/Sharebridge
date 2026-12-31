import { GuidelinesView } from '@/components/info-views';
import { title } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.settings.pages.guidelines[0]);

export default function Page() {
  return <GuidelinesView />;
}
