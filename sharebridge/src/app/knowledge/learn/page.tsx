import { EduListView } from '@/components/module-views';
import { loadList, title, type Search } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.edu.learn);

export default async function Page({ searchParams }: { searchParams: Search }) {
  return <EduListView side="learn" {...await loadList(['teach'], searchParams)} />;
}
