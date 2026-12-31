import 'server-only';
import { ACCOUNT_TYPES, DISTRICT_KEYS, KINDS, ORG_TYPES, type Kind } from '@/lib/constants';
import type { AdminStats, AdminUser, AdminUserRow } from '@/lib/types';
import { Check, checkEducator, checkPin, cleanText, normalizeLogin } from '@/lib/validation';
import { hashSecret } from './crypto';
import { db } from './db';
import { AppError, invalid } from './errors';
import { createUser } from './people';
import { removeDemo } from './seed';
import type { Prefs, Viewer } from './session';
import { requireAdmin } from './site';

/** Only administrators reach anything in this file. Private messages, passwords and PINs are not available even here. */

export async function adminStats(viewer: Viewer): Promise<AdminStats> {
  requireAdmin(viewer);
  const d = await db();
  const types = await d.q<{ key: string; n: number }>('select account_type as key, count(*)::int as n from profiles group by 1');
  const kinds = await d.q<{ key: Kind; n: number }>('select kind as key, count(*)::int as n from posts group by 1');
  const one = (await d.one<{ week: number; demo: number }>(
    `select (select count(*)::int from users where created_at > now() - interval '7 days') as week, (select count(*)::int from users where is_demo) as demo`))!;
  const sum = (rows: { n: number }[]) => rows.reduce((total, r) => total + r.n, 0);
  return {
    members: sum(types), posts: sum(kinds), week: one.week, demo: one.demo,
    types: Object.fromEntries(ACCOUNT_TYPES.map((t) => [t, types.find((r) => r.key === t)?.n ?? 0])),
    kinds: Object.fromEntries(KINDS.map((k) => [k, kinds.find((r) => r.key === k)?.n ?? 0])),
  };
}

const PAGE = 30;

export async function listUsers(viewer: Viewer, f: { q?: string; type?: string; page: number }): Promise<{ users: AdminUserRow[]; total: number; more: boolean }> {
  requireAdmin(viewer);
  const words = cleanText(f.q).slice(0, 80);
  // Phone numbers are stored in one spelling, so whatever way one is typed is turned into that spelling first.
  const like = `%${(normalizeLogin(words) ?? words).replace(/[\\%_]/g, '\\$&')}%`;
  const type = (ACCOUNT_TYPES as readonly string[]).includes(f.type ?? '') ? f.type : '';
  const where = `($1 = '%%' or p.name ilike $1 or u.login_id ilike $1 or p.affiliation ilike $1) and ($2 = '' or p.account_type = $2)`;
  const d = await db();
  const [users, count] = await Promise.all([
    d.q<Omit<AdminUserRow, 'created_at'> & { created_at: Date }>(
      `select u.id, u.login_id, u.role, u.is_demo, u.suspended_at is not null as suspended, u.created_at, p.name, p.account_type, p.district, p.area, p.photo_id,
              (select count(*)::int from posts where owner_id = u.id) as posts
         from users u join profiles p on p.user_id = u.id where ${where} order by u.created_at desc, u.id limit $3::int offset $4::int`,
      [like, type, PAGE + 1, (f.page - 1) * PAGE]),
    d.one<{ n: number }>(`select count(*)::int as n from users u join profiles p on p.user_id = u.id where ${where}`, [like, type]),
  ]);
  return { users: users.slice(0, PAGE).map((u) => ({ ...u, created_at: new Date(u.created_at).toISOString() })), total: count!.n, more: users.length > PAGE };
}

export async function getUser(viewer: Viewer, id: string): Promise<AdminUser | null> {
  requireAdmin(viewer);
  const row = await (await db()).one<Omit<AdminUser, 'created_at'> & { created_at: Date }>(
    `select u.id, u.login_id, u.role, u.is_demo, u.suspended_at is not null as suspended, u.created_at, u.guardian_name,
            p.name, p.account_type, p.district, p.area, p.photo_id, p.affiliation, p.bio, p.private_contact,
            coalesce((select org_type from organizations where user_id = u.id), '') as org_type,
            (select count(*)::int from posts where owner_id = u.id) as posts
       from users u join profiles p on p.user_id = u.id where u.id = $1`, [id]);
  return row && { ...row, created_at: new Date(row.created_at).toISOString() };
}

const ROLES = ['member', 'moderator', 'admin'] as const;

export async function saveUser(viewer: Viewer, id: string, input: Record<string, unknown>) {
  const old = await getUser(viewer, id);
  if (!old) throw new AppError('not_found', 404);
  const c = new Check(input);
  const type = c.pick('account_type', ACCOUNT_TYPES);
  const role = c.pick('role', ROLES);
  const v = {
    name: c.text('name', { min: 2, max: 60 }), district: c.pick('district', DISTRICT_KEYS), area: c.text('area', { max: 80, optional: true }),
    affiliation: c.text('affiliation', { max: 100, optional: true }), bio: c.text('bio', { max: 400, optional: true }),
    private_contact: c.text('private_contact', { max: 120, optional: true }),
    guardian_name: type === 'child' ? c.text('guardian_name', { min: 2, max: 60 }) : '',
    org_type: type === 'organization' ? c.pick('org_type', ORG_TYPES) : null,
  };
  const login = normalizeLogin(input.login);
  if (!login) c.fail('login', 'login_invalid');
  const password = typeof input.password === 'string' ? input.password : '';
  if (password && (password.length < 8 || password.length > 200)) c.fail('password', 'password_short');
  const pin = cleanText(input.pin) ? checkPin(input.pin) : '';
  if (pin === null || (type === 'child' && old.account_type !== 'child' && !pin)) c.fail('pin', 'pin_invalid');
  // Nobody can lock themselves out, and a child is never given responsibility for others.
  if (id === viewer.id && role !== 'admin') c.fail('role', 'own_role');
  if (type === 'child' && role !== 'member') c.fail('role', 'child_role');
  // The sign-in buttons for the sample accounts must keep working.
  if (old.is_demo && login !== old.login_id) c.fail('login', 'demo_fixed');
  if (old.is_demo && password) c.fail('password', 'demo_fixed');
  if (!c.ok) throw invalid(c.errors);

  const [passwordHash, pinHash] = await Promise.all([password ? hashSecret(password) : null, pin ? hashSecret(pin) : null]);
  await (await db()).tx(async (t) => {
    if (login !== old.login_id && (await t.one('select 1 from users where login_id = $1 and id <> $2', [login, id]))) throw invalid({ login: 'login_used' });
    await t.q(
      `update users set login_id = $2, role = $3, guardian_name = $4, password_hash = coalesce($5, password_hash),
         guardian_pin_hash = case when $6::boolean then coalesce($7, guardian_pin_hash) end where id = $1`,
      [id, login, role, v.guardian_name, passwordHash, type === 'child', pinHash]);
    await t.q(
      `update profiles set name = $2, account_type = $3, district = $4, area = $5, affiliation = $6, bio = $7, private_contact = $8,
         photo_id = case when $9::boolean then null else photo_id end where user_id = $1`,
      [id, v.name, type, v.district, v.area, v.affiliation, v.bio, v.private_contact, input.remove_photo === true]);
    if (v.org_type) await t.q('insert into organizations (user_id, org_type) values ($1,$2) on conflict (user_id) do update set org_type = $2', [id, v.org_type]);
    else await t.q('delete from organizations where user_id = $1', [id]);
    // A new password signs the person out everywhere, except the administrator who is changing their own right now.
    if (passwordHash && id !== viewer.id) await t.q('delete from sessions where user_id = $1', [id]);
  });
}

export async function addUser(viewer: Viewer, input: Record<string, unknown>, prefs: Prefs): Promise<{ id: string }> {
  requireAdmin(viewer);
  // The administrator is told to have the person's permission. The person sees the terms when they first use the account.
  const { id } = await createUser(await db(), { ...input, agree: true, guardian_confirmed: true }, { ...prefs, lang: 'bn', theme: 'light', text_size: 'normal' });
  return { id };
}

export async function suspendUser(viewer: Viewer, id: string, suspended: boolean) {
  requireAdmin(viewer);
  if (id === viewer.id) throw new AppError('own_account', 400);
  const d = await db();
  await d.q('update users set suspended_at = case when $2::boolean then now() end where id = $1', [id, suspended]);
  if (suspended) await d.q('delete from sessions where user_id = $1', [id]);
}

export async function deleteUser(viewer: Viewer, id: string) {
  requireAdmin(viewer);
  if (id === viewer.id) throw new AppError('own_account', 400);
  if (!(await (await db()).one('delete from users where id = $1 returning id', [id]))) throw new AppError('not_found', 404);
}

export async function saveUserEducator(viewer: Viewer, id: string, input: Record<string, unknown>) {
  const user = await getUser(viewer, id);
  if (!user) throw new AppError('not_found', 404);
  if (user.account_type === 'child') throw new AppError('child_teach', 403);
  const { value: v, errors, ok } = checkEducator(input);
  if (!ok) throw invalid(errors);
  await (await db()).q(
    `insert into educator_qualifications (user_id, level, institution, subjects, experience) values ($1,$2,$3,$4,$5)
     on conflict (user_id) do update set level = $2, institution = $3, subjects = $4, experience = $5, updated_at = now()`,
    [id, v.level, v.institution, v.subjects, v.experience]);
}

export async function hidePost(viewer: Viewer, id: string, hidden: boolean) {
  requireAdmin(viewer);
  if (!(await (await db()).one('update posts set hidden_at = case when $2::boolean then now() end where id = $1 returning id', [id, hidden]))) throw new AppError('not_found', 404);
}

export async function clearDemo(viewer: Viewer) {
  requireAdmin(viewer);
  await (await db()).tx((t) => removeDemo(t));
}
