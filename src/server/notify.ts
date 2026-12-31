import 'server-only';
import * as webpush from 'web-push';
import { BLOOD_GROUPS, DISTRICT_KEYS, postPath, showGroup, type Kind, type Lang } from '@/lib/constants';
import { fill, formatDateTime, placeName } from '@/lib/format';
import { dictionaries, type Dictionary } from '@/lib/i18n';
import type { NotificationPrefs } from '@/lib/types';
import { db } from './db';
import { AppError } from './errors';
import { getSecret, getSite } from './site';
import type { Viewer } from './session';

/** The browser makers' own delivery services. Anything else is refused, so nobody can make this server call other addresses. */
const SERVICES = /^https:\/\/([\w-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)\//;
const allowed = (endpoint: string) =>
  SERVICES.test(endpoint) || (!!process.env.TEST_PUSH_SERVICE && endpoint.startsWith(process.env.TEST_PUSH_SERVICE));

const keys = async () => JSON.parse(await getSecret('push_keys', () => JSON.stringify(webpush.generateVAPIDKeys()))) as { publicKey: string; privateKey: string };
export const publicPushKey = async () => (await keys()).publicKey;

export async function subscribe(viewer: Viewer, input: Record<string, unknown>) {
  const endpoint = String(input.endpoint ?? '');
  const k = (input.keys ?? {}) as Record<string, unknown>;
  if (!allowed(endpoint) || endpoint.length > 1000 || typeof k.p256dh !== 'string' || typeof k.auth !== 'string' || k.p256dh.length > 200 || k.auth.length > 100) {
    throw new AppError('push_unsupported', 400);
  }
  const d = await db();
  await d.q(
    `insert into push_subscriptions (endpoint, user_id, p256dh, auth) values ($1,$2,$3,$4)
     on conflict (endpoint) do update set user_id = $2, p256dh = $3, auth = $4`, [endpoint, viewer.id, k.p256dh, k.auth]);
  await d.q('insert into notification_prefs (user_id, blood_district) values ($1,$2) on conflict do nothing', [viewer.id, viewer.district]);
}

export const unsubscribe = async (viewer: Viewer, endpoint: unknown) => {
  await (await db()).q('delete from push_subscriptions where endpoint = $1 and user_id = $2', [String(endpoint ?? ''), viewer.id]);
};

export async function getNotificationPrefs(viewer: Viewer): Promise<NotificationPrefs> {
  const row = await (await db()).one<NotificationPrefs>(
    'select replies, blood_alerts, blood_district, blood_group from notification_prefs where user_id = $1', [viewer.id]);
  return row ?? { replies: true, blood_alerts: false, blood_district: viewer.district, blood_group: '' };
}

export async function saveNotificationPrefs(viewer: Viewer, input: Record<string, unknown>) {
  const district = DISTRICT_KEYS.includes(String(input.blood_district)) ? String(input.blood_district) : viewer.district;
  const group = (BLOOD_GROUPS as readonly string[]).includes(String(input.blood_group)) ? String(input.blood_group) : '';
  // Accounts for people under 18 never receive calls for blood donors.
  const alerts = input.blood_alerts === true && viewer.account_type !== 'child';
  await (await db()).q(
    `insert into notification_prefs (user_id, replies, blood_alerts, blood_district, blood_group) values ($1,$2,$3,$4,$5)
     on conflict (user_id) do update set replies = $2, blood_alerts = $3, blood_district = $4, blood_group = $5`,
    [viewer.id, input.replies !== false, alerts, district, group]);
}

interface Target { endpoint: string; p256dh: string; auth: string; lang: Lang }
type Words = (t: Dictionary, lang: Lang) => { title: string; body: string };

/** Sends to each phone in its owner's language. A phone that has turned notifications off is forgotten. */
async function send(targets: Target[], words: Words, url: string, tag: string) {
  if (!targets.length) return;
  const [vapid, site] = await Promise.all([keys(), getSite()]);
  const subject = site.email ? `mailto:${site.email}` : process.env.SITE_URL?.startsWith('https://') ? process.env.SITE_URL : 'mailto:notifications@sharebridge.app';
  const gone: string[] = [];
  const queue = [...targets];
  const worker = async () => {
    for (let s = queue.pop(); s; s = queue.pop()) {
      const { title, body } = words(dictionaries[s.lang], s.lang);
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body, url, tag }),
          { vapidDetails: { subject, ...vapid }, TTL: 12 * 60 * 60, urgency: 'high', timeout: 8000 });
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) gone.push(s.endpoint);
        else console.warn('Notification not delivered:', code ?? (e as Error).message);
      }
    }
  };
  await Promise.all(Array.from({ length: 20 }, worker));
  if (gone.length) await (await db()).q('delete from push_subscriptions where endpoint = any($1::text[])', [gone]);
}

const SELECT = `select s.endpoint, s.p256dh, s.auth, f.lang from push_subscriptions s join users u on u.id = s.user_id and u.suspended_at is null
  join preferences f on f.user_id = s.user_id left join notification_prefs n on n.user_id = s.user_id`;

/** The words of a private message are never put in a notification, because it can show on a locked screen. */
export async function notifyMessage(from: Viewer, toId: string, conversation: string, answered: Kind | null) {
  const d = await db();
  const waiting = await d.one('select 1 from conversations where id = $1 and pending_guardian_id = $2', [conversation, toId]);
  const targets = await d.q<Target>(`${SELECT} where s.user_id = $1 and coalesce(n.replies, true)`, [toId]);
  await send(targets, (t) => ({
    title: waiting ? t.app.name : from.name,
    body: waiting ? t.messages.pendingApprove : answered ? t.push.responded[answered] : t.push.message,
  }), `/profile/messages/${conversation}`, `chat-${conversation}`);
}

export async function notifyOwner(from: Viewer, postId: string, what: 'comment' | 'contribution') {
  const d = await db();
  const post = await d.one<{ owner_id: string; kind: Kind }>('select owner_id, kind from posts where id = $1', [postId]);
  if (!post || post.owner_id === from.id) return;
  const targets = await d.q<Target>(`${SELECT} where s.user_id = $1 and coalesce(n.replies, true)`, [post.owner_id]);
  await send(targets, (t) => ({ title: from.name, body: t.push[what] }), postPath(post.kind, postId), `post-${postId}`);
}

/** Tells willing donors in the same district. They choose this themselves, and may choose a blood group; nothing is suggested. */
export async function notifyBloodRequest(postId: string) {
  const d = await db();
  const r = await d.one<{ owner_id: string; district: string; area: string; blood_group: string; hospital: string; needed_at: Date }>(
    `select p.owner_id, p.district, p.area, b.blood_group, b.hospital, b.needed_at from posts p join blood_requests b on b.post_id = p.id where p.id = $1`, [postId]);
  if (!r) return;
  const targets = await d.q<Target>(
    `${SELECT} where n.blood_alerts and n.blood_district = $1 and (n.blood_group = '' or n.blood_group = $2) and s.user_id <> $3 limit 5000`,
    [r.district, r.blood_group, r.owner_id]);
  await send(targets, (t, lang) => ({
    title: fill(t.blood.headline, { group: showGroup(r.blood_group) }, lang),
    body: `${r.hospital}, ${placeName(r.district, r.area, lang)}. ${formatDateTime(r.needed_at, lang)}`,
  }), `/blood/${postId}`, `blood-${postId}`);
}

export async function notifyStaff(what: 'report' | 'inbox') {
  const targets = await (await db()).q<Target>(`${SELECT} where u.role in ('admin','moderator')`);
  await send(targets, (t) => ({ title: t.app.name, body: t.push[what] }), what === 'report' ? '/admin' : '/admin/inbox', what);
}
