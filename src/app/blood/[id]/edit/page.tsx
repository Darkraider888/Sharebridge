import { EditPost } from '@/components/post-page';
import { loadOwnPost, title, type Params } from '@/server/page-helpers';

export const generateMetadata = () => title((t) => t.blood.editTitle);

export default async function Page({ params }: { params: Params }) {
  return <EditPost post={await loadOwnPost(['blood'], params)} />;
}
