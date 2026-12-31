import { EditPost } from '@/components/post-page';
import { loadOwnPost, title, type Params } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.edu.editTitle);

export default async function Page({ params }: { params: Params }) {
  return <EditPost post={await loadOwnPost(['learn', 'teach'], params)} />;
}
