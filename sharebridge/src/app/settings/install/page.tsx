import { InstallView } from '@/components/info-views';
import { title } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.install.title);

export default function Page() {
  return <InstallView />;
}
