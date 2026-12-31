import { EduListView } from '@/components/module-views';
import { loadList, title, type Search } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.edu.teach);

export default async function Page({ searchParams }: { searchParams: Search }) {
  return <EduListView side="teach" {...await loadList(['learn'], searchParams)} />;
}
