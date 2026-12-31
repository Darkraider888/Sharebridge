import { EmergencyView } from '@/components/info-views';
import { title } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.settings.pages.emergency[0]);

export default function Page() {
  return <EmergencyView />;
}
