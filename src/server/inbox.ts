import 'server-only';
import { CONTACT_TOPICS } from '@/lib/constants';
import type { InboxItem, Person } from '@/lib/types';
import { Check, normalizeLogin } from '@/lib/validation';
import { newId } from './crypto';
import { db } from './db';
import { AppError, invalid } from './errors';
import { personSql } from './people';
import { makeResetLink } from './recovery';
import type { Viewer } from './session';
import { isStaff, requireAdmin } from './site';

export async function writeToTeam(viewer: Viewer | null, input: Record<string, unknown>) {
  const c = new Check(input);
  const v = {
    topic: c.pick('topic', CONTACT_TOPICS), name: c.text('name', { max: 60, min: 2 }),
    reply_to: c.text('reply_to', { max: 160, optional: !!viewer }), body: c.text('body', { max: 2000, min: 10 }),
  };
  if (!c.ok) throw invalid(c.errors);
  await (await db()).q('insert into contact_messages (id, topic, user_id, name, reply_to, body) values ($1,$2,$3,$4,$5,$6)',
    [newId(), v.topic, viewer?.id ?? null, v.name, v.reply_to, v.body]);
}

function requireStaff(viewer: Viewer) {
  if (!isStaff(viewer)) throw new AppError('not_found', 404);
}

export async function listInbox(viewer: Viewer, status: 'open' | 'handled'): Promise<InboxItem[]> {
  requireStaff(viewer);
  // Requests for a new password show a private sign-in address, so only administrators see them.
  const rows = await (await db()).q<Omit<InboxItem, 'created_at'> & { created_at: Date }>(
    `select m.id, m.topic, m.name, m.reply_to, m.body, m.created_at, m.status, ${personSql('m.user_id')} as person
       from contact_messages m where m.status = $1 and ($2 or m.topic <> 'password') order by m.created_at desc limit 100`, [status, viewer.role === 'admin']);
  return rows.map((r) => ({ ...r, created_at: new Date(r.created_at).toISOString() }));
}

export async function setHandled(viewer: Viewer, id: string, handled: boolean) {
  requireStaff(viewer);
  await (await db()).q(`update contact_messages set status = $2, handled_at = case when $2 = 'handled' then now() end where id = $1`, [id, handled ? 'handled' : 'open']);
}

/** Makes the link for someone who asked for a new password. It must be sent to the number or email they sign in with. */
export async function linkForRequest(viewer: Viewer, id: string): Promise<{ link: string }> {
  requireAdmin(viewer);
  const d = await db();
  const row = await d.one<{ user_id: string }>(`select user_id from contact_messages where id = $1 and topic = 'password'`, [id]);
  if (!row) throw new AppError('not_found', 404);
  return { link: await makeResetLink(row.user_id) };
}

export async function staffCounts(viewer: Viewer) {
  requireStaff(viewer);
  return (await (await db()).one<{ reports: number; inbox: number }>(
    `select (select count(*)::int from reports where status = 'open') as reports,
            (select count(*)::int from contact_messages where status = 'open' and ($1 or topic <> 'password')) as inbox`, [viewer.role === 'admin']))!;
}

export async function listStaff(viewer: Viewer): Promise<{ person: Person; role: string }[]> {
  requireAdmin(viewer);
  return (await db()).q(`select ${personSql('u.id')} as person, u.role from users u where u.role <> 'member' order by u.role, u.created_at`);
}

export async function setModerator(viewer: Viewer, input: Record<string, unknown>) {
  requireAdmin(viewer);
  const d = await db();
  if (input.remove === true) {
    await d.q(`update users set role = 'member' where id = $1 and role = 'moderator'`, [String(input.id ?? '')]);
    return;
  }
  const login = normalizeLogin(input.login);
  if (!login) throw invalid({ login: 'login_invalid' });
  const row = await d.one(
    `update users u set role = 'moderator' from profiles p where p.user_id = u.id and p.account_type <> 'child'
        and u.login_id = $1 and u.role = 'member' and u.suspended_at is null returning u.id`, [login]);
  if (!row) throw invalid({ login: 'no_account' });
}
