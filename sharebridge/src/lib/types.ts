import type { Kind, Status, Urgency } from './constants';

export interface Person {
  id: string;
  name: string;
  photo_id: string | null;
  account_type: 'individual' | 'volunteer' | 'organization' | 'child';
  org_type: string | null;
  affiliation: string;
  has_certificate: boolean;
  is_demo: boolean;
}

export interface BloodDetail {
  blood_group: string; units: number; hospital: string; needed_at: string; urgency: Urgency;
  reason: string; contact_name: string; phone: string; whatsapp: string; extra: string;
}
export interface EduDetail {
  category: string; subject: string; custom_subject: string; level: string; mode: string; group_size: string;
  learners: number; schedule: string; materials: string; extra: string; involves_children: boolean;
}
export interface ItemDetail {
  category: string; name: string; quantity: number; condition: string | null; delivery: string | null;
  description: string; photos: string[];
}
export interface PostRef { id: string; kind: Kind; title: string; subject: string | null; status: Status }

export interface Post {
  id: string; kind: Kind; status: Status; chosen_status: string; closed: boolean;
  district: string; area: string; created_at: string; is_demo: boolean; hidden: boolean;
  is_owner: boolean;
  /** The owner, or an administrator. */
  can_manage: boolean; owner: Person;
  blood: BloodDetail | null; edu: EduDetail | null; item: ItemDetail | null;
  linked_to: PostRef | null; linked_from: PostRef[];
  responses: number; comments: number; my_response: boolean;
}

export interface CommentView { id: string; body: string; created_at: string; author: Person; mine: boolean }
export interface ResponseView { id: string; note: string; created_at: string; person: Person }
export interface ContributionView { id: string; kind: string; note: string; created_at: string; person: Person; mine: boolean }

export interface MessageView {
  id: string; seq: number; mine: boolean; kind: 'text' | 'response'; body: string; created_at: string; post: PostRef | null;
}
export interface ConversationSummary {
  id: string; other: Person; last: string; last_kind: string; last_at: string; unread: number; pending: 'none' | 'approve' | 'waiting';
}

export interface DocumentView {
  id: string; category: 'academic' | 'skill' | 'work'; doc_type: string; title: string; file_id: string; published: boolean; created_at: string;
}
export interface DemoAccount { role: string; name: string; login: string; password: string; pin: string }
export interface AdminStats { members: number; posts: number; week: number; demo: number; types: Record<string, number>; kinds: Record<string, number> }
export interface AdminUserRow {
  id: string; login_id: string; role: 'member' | 'moderator' | 'admin'; is_demo: boolean; suspended: boolean; created_at: string;
  name: string; account_type: Person['account_type']; district: string; area: string; photo_id: string | null; posts: number;
}
export interface AdminUser extends AdminUserRow { guardian_name: string; affiliation: string; bio: string; private_contact: string; org_type: string }
export interface SiteDetails { operator: string; about: string; email: string; phone: string }
export interface NotificationPrefs { replies: boolean; blood_alerts: boolean; blood_district: string; blood_group: string }
export interface InboxItem { id: string; topic: string; name: string; reply_to: string; body: string; created_at: string; status: string; person: Person | null }
export interface Educator {
  level: string; institution: string; subjects: string; experience: string;
}
