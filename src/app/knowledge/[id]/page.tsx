import { PostView } from '@/components/post-view';
import { loadPost, postMetadata, type Params, type Search } from '@/server/page-helpers';

export const generateMetadata = ({ params }: { params: Params }) => postMetadata(params);

export default async function Page({ params, searchParams }: { params: Params; searchParams: Search }) {
  return <PostView {...await loadPost(['learn', 'teach'], params, searchParams)} />;
}
