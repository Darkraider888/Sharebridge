import { ItemListView } from '@/components/module-views';
import { loadList, title, type Search } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.item.need);

export default async function Page({ searchParams }: { searchParams: Search }) {
  return <ItemListView side="need" {...await loadList(['give'], searchParams)} />;
}
