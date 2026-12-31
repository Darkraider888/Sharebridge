import { SettingsView } from '@/components/settings-views';
import { title } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.settings.title);

export default function Page() {
  return <SettingsView />;
}
