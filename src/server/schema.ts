/**
 * The whole database. Runs on the embedded local PostgreSQL and on any hosted PostgreSQL.
 * Every statement can be run again safely, so the app applies it each time it starts.
 */
export const SCHEMA = `
create table if not exists users (
  id text primary key,
  login_id text not null unique,
  password_hash text not null,
  role text not null default 'member' check (role in ('member','moderator')),
  guardian_name text not null default '',
  guardian_pin_hash text,
  is_demo boolean not null default false,
  suspended_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists files (
  id text primary key,
  owner_id text not null references users(id) on delete cascade,
  purpose text not null check (purpose in ('avatar','item','document')),
  mime text not null check (mime in ('image/jpeg','image/png')),
  size integer not null,
  data bytea not null,
  created_at timestamptz not null default now()
);
create index if not exists files_owner on files(owner_id);

create table if not exists profiles (
  user_id text primary key references users(id) on delete cascade,
  name text not null,
  account_type text not null check (account_type in ('individual','volunteer','organization','child')),
  district text not null,
  area text not null default '',
  photo_id text references files(id) on delete set null,
  affiliation text not null default '',
  bio text not null default '',
  private_contact text not null default ''
);

create table if not exists preferences (
  user_id text primary key references users(id) on delete cascade,
  lang text not null default 'bn' check (lang in ('bn','en')),
  theme text not null default 'light' check (theme in ('light','dark')),
  text_size text not null default 'normal' check (text_size in ('normal','large','xlarge','huge'))
);

create table if not exists organizations (
  user_id text primary key references users(id) on delete cascade,
  org_type text not null
);

create table if not exists sessions (
  token_hash text primary key,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists sessions_user on sessions(user_id);

create table if not exists educator_qualifications (
  user_id text primary key references users(id) on delete cascade,
  level text not null,
  institution text not null,
  subjects text not null,
  experience text not null default '',
  updated_at timestamptz not null default now()
);

-- Academic certificates, optional skill certificates and work samples.
-- consent_at is required: a document cannot exist without recorded consent.
create table if not exists educator_documents (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  category text not null check (category in ('academic','skill','work')),
  doc_type text not null,
  title text not null,
  file_id text not null references files(id) on delete cascade,
  published boolean not null default true,
  consent_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists documents_user on educator_documents(user_id);

create table if not exists posts (
  id text primary key,
  kind text not null check (kind in ('blood','learn','teach','need','give')),
  owner_id text not null references users(id) on delete cascade,
  status text not null,
  district text not null,
  area text not null default '',
  linked_post_id text references posts(id) on delete set null,
  hidden_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  owner_seen_at timestamptz not null default now()
);
create index if not exists posts_feed on posts(kind, created_at desc);
create index if not exists posts_owner on posts(owner_id);
create index if not exists posts_link on posts(linked_post_id);

create table if not exists blood_requests (
  post_id text primary key references posts(id) on delete cascade,
  blood_group text not null check (blood_group in ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  units integer not null check (units between 1 and 20),
  hospital text not null,
  needed_at timestamptz not null,
  urgency text not null check (urgency in ('now','day','planned')),
  reason text not null default '',
  contact_name text not null default '',
  phone text not null default '',
  whatsapp text not null default '',
  extra text not null default '',
  consent_at timestamptz not null
);

create table if not exists education_posts (
  post_id text primary key references posts(id) on delete cascade,
  category text not null,
  subject text not null,
  custom_subject text not null default '',
  level text not null,
  mode text not null,
  group_size text not null,
  learners integer not null default 0,
  schedule text not null default '',
  materials text not null default '',
  extra text not null default '',
  involves_children boolean not null default false,
  guardian_confirmed_at timestamptz,
  check (not involves_children or guardian_confirmed_at is not null)
);

create table if not exists item_posts (
  post_id text primary key references posts(id) on delete cascade,
  category text not null,
  name text not null,
  quantity integer not null check (quantity between 1 and 1000),
  condition text,
  delivery text,
  description text not null default ''
);

create table if not exists item_photos (
  post_id text not null references posts(id) on delete cascade,
  file_id text not null references files(id) on delete cascade,
  position integer not null,
  primary key (post_id, file_id)
);

create table if not exists responses (
  id text primary key,
  post_id text not null references posts(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

create table if not exists comments (
  id text primary key,
  post_id text not null references posts(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists comments_post on comments(post_id, created_at);

create table if not exists contributions (
  id text primary key,
  post_id text not null references posts(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  kind text not null,
  note text not null,
  created_at timestamptz not null default now()
);
create index if not exists contributions_post on contributions(post_id);

-- One conversation per pair of people. pending_guardian_id is set while a guardian still has to allow the contact.
create table if not exists conversations (
  id text primary key,
  user_a text not null references users(id) on delete cascade,
  user_b text not null references users(id) on delete cascade,
  pending_guardian_id text references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  unique (user_a, user_b),
  check (user_a < user_b)
);
create index if not exists conversations_b on conversations(user_b);

create table if not exists messages (
  id text primary key,
  seq integer generated always as identity,
  conversation_id text not null references conversations(id) on delete cascade,
  sender_id text not null references users(id) on delete cascade,
  kind text not null default 'text' check (kind in ('text','response')),
  body text not null default '',
  post_id text references posts(id) on delete set null,
  post_kind text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists messages_conversation on messages(conversation_id, seq);

create table if not exists blocks (
  blocker_id text not null references users(id) on delete cascade,
  blocked_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

create table if not exists reports (
  id text primary key,
  reporter_id text references users(id) on delete set null,
  target_type text not null check (target_type in ('post','comment','user','document','contribution')),
  target_id text not null,
  reason text not null,
  details text not null default '',
  evidence text not null default '',
  status text not null default 'open' check (status in ('open','handled')),
  action text,
  handled_by text references users(id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists reports_status on reports(status, created_at desc);

-- Small facts about this copy of ShareBridge: who runs it, notification keys, and the one-time setup code.
create table if not exists app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

create table if not exists contact_messages (
  id text primary key,
  topic text not null,
  user_id text references users(id) on delete cascade,
  name text not null default '',
  reply_to text not null default '',
  body text not null default '',
  status text not null default 'open' check (status in ('open','handled')),
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists contact_status on contact_messages(status, created_at desc);

-- A link for choosing a new password. Only a fingerprint is stored, so the database never holds a usable link.
create table if not exists reset_tokens (
  token_hash text primary key,
  user_id text not null references users(id) on delete cascade,
  expires_at timestamptz not null
);

create table if not exists notification_prefs (
  user_id text primary key references users(id) on delete cascade,
  replies boolean not null default true,
  blood_alerts boolean not null default false,
  blood_district text not null default '',
  blood_group text not null default ''
);
create index if not exists blood_alerts on notification_prefs(blood_district) where blood_alerts;

create table if not exists push_subscriptions (
  endpoint text primary key,
  user_id text not null references users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_user on push_subscriptions(user_id);

alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check check (role in ('member','moderator','admin'));
alter table users add column if not exists agreed_at timestamptz not null default now();

create table if not exists rate_events (
  bucket text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_events_bucket on rate_events(bucket, created_at);
`;

/**
 * Hosted services such as Supabase also expose tables through a public web API.
 * Turning on row level security without adding any policy closes that door completely:
 * only this server, which connects as the table owner, can read or change anything.
 */
export const TABLES = [
  'users', 'files', 'profiles', 'preferences', 'organizations', 'sessions', 'educator_qualifications', 'educator_documents',
  'posts', 'blood_requests', 'education_posts', 'item_posts', 'item_photos', 'responses', 'comments', 'contributions',
  'conversations', 'messages', 'blocks', 'reports', 'rate_events', 'app_settings', 'contact_messages', 'reset_tokens', 'notification_prefs', 'push_subscriptions',
];
