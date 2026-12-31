import { ForgotView } from '@/components/recovery-views';
import { title } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.recovery.title);

export default function Page() {
  return <ForgotView />;
}
