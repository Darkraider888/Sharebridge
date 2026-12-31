import { GuestProfileView, ProfileView } from '@/components/profile-views';
import { title } from '@/server/page-helpers';
import { getOwnProfile, hasAcademicCertificate } from '@/server/people';
import { getViewer } from '@/server/session';
import { staffCounts } from '@/server/inbox';
import { isStaff } from '@/server/site';
import { unreadCounts } from '@/server/talk';

export const generateMetadata = () => title((t) => t.profile.title);

export default async function Page() {
  const viewer = await getViewer();
  if (!viewer) return <GuestProfileView />;
  const [p, unread, hasCertificate, work] = await Promise.all([
    getOwnProfile(viewer), unreadCounts(viewer), hasAcademicCertificate(viewer.id), isStaff(viewer) ? staffCounts(viewer) : null,
  ]);
  return (
    <ProfileView
      profile={{ id: viewer.id, name: p.name, account_type: p.account_type, photo_id: p.photo_id, district: p.district, area: p.area, login_id: p.login_id, guardian_name: p.guardian_name }}
      messages={unread.messages} comments={unread.comments} hasCertificate={hasCertificate} staffWork={work ? work.reports + work.inbox : 0}
    />
  );
}
