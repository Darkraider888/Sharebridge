import { EditProfileView } from '@/components/profile-views';
import { signedIn, title } from '@/server/page-helpers';
import { getOwnProfile } from '@/server/people';

export const generateMetadata = () => title((t) => t.profile.edit);

export default async function Page() {
  const p = await getOwnProfile(await signedIn('/profile/edit'));
  return <EditProfileView profile={{ name: p.name, account_type: p.account_type, district: p.district, area: p.area, affiliation: p.affiliation, bio: p.bio, private_contact: p.private_contact, photo_id: p.photo_id }} />;
}
