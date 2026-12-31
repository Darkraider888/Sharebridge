import { InboxView } from '@/components/message-views';
import { signedIn, title } from '@/server/page-helpers';
import { listConversations } from '@/server/talk';

export const generateMetadata = () => title((t) => t.messages.title);

export default async function Page() {
  return <InboxView conversations={await listConversations(await signedIn('/profile/messages'))} />;
}
