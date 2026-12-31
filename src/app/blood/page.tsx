import { BloodView } from '@/components/module-views';
import { loadList, title, type Search } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.modules.blood.name);

export default async function Page({ searchParams }: { searchParams: Search }) {
  return <BloodView {...await loadList(['blood'], searchParams)} />;
}
