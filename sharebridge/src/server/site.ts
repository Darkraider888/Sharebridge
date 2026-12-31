import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { normalizePhone, type FieldErrors } from '@/lib/validation';
import { cleanText } from '@/lib/validation';
import type { SiteDetails } from '@/lib/types';
import { newId } from './crypto';
import { db, type Db } from './db';
import { AppError, invalid } from './errors';
import { createUser } from './people';
import type { Prefs, Viewer } from './session';

const read = async (d: Db, key: string): Promise<string | null> =>
  (await d.one<{ value: string }>('select value from app_settings where key = $1', [key]))?.value ?? null;

const write = (d: Db, key: string, value: string) =>
  d.q('insert into app_settings (key, value) values ($1,$2) on conflict (key) do update set value = $2, updated_at = now()', [key, value]);

/* ---------- Who runs this copy of ShareBridge ---------- */

const EMPTY: SiteDetails = { operator: '', about: '', email: '', phone: '' };

export const getSite = cache(async (): Promise<SiteDetails> => {
  const saved = await read(await db(), 'site');
  return saved ? { ...EMPTY, ...(JSON.parse(saved) as Partial<SiteDetails>) } : EMPTY;
});

export function checkSite(input: Record<string, unknown>) {
  const errors: FieldErrors = {};
  const value: SiteDetails = {
    operator: cleanText(input.operator).slice(0, 100), about: cleanText(input.about).slice(0, 600),
    email: cleanText(input.email).slice(0, 160), phone: normalizePhone(input.phone) ?? '',
  };
  if (value.operator.length < 2) errors.operator = 'required';
  if (value.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.email)) errors.email = 'email_invalid';
  if (normalizePhone(input.phone) === null) errors.phone = 'phone_invalid';
  return { value, errors, ok: Object.keys(errors).length === 0 };
}

export async function saveSite(input: Record<string, unknown>) {
  const { value, errors, ok } = checkSite(input);
  if (!ok) throw invalid(errors);
  await write(await db(), 'site', JSON.stringify(value));
}

/** The address people use to reach this site, for links in messages and previews. */
export async function siteAddress(): Promise<string> {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto')?.split(',')[0] ?? 'http';
  return `${proto}://${host}`;
}

/* ---------- The first administrator ---------- */

const hasAdmin = async (d: Db) => !!(await d.one(`select 1 from users where role = 'admin' limit 1`));

/**
 * Until there is an administrator, a private link is printed where only the person running the server can see it:
 * the terminal on your own computer, or the logs of the hosting service.
 */
export async function announceSetup(d: Db) {
  if (await hasAdmin(d)) return;
  await d.q(`insert into app_settings (key, value) values ('setup_code', $1) on conflict (key) do nothing`, [newId(20)]);
  const code = await read(d, 'setup_code');
  console.log(`\n  ShareBridge has no administrator yet. Open this private link to create one:\n  ${process.env.SITE_URL?.replace(/\/$/, '') ?? `http://localhost:${process.env.PORT || 3000}`}/setup?code=${code}\n`);
}

export async function setupAllowed(code: unknown): Promise<boolean> {
  const d = await db();
  if (typeof code !== 'string' || code.length !== 20 || (await hasAdmin(d))) return false;
  return (await read(d, 'setup_code')) === code;
}

export async function createAdmin(input: Record<string, unknown>, prefs: Prefs) {
  if (!(await setupAllowed(input.code))) throw new AppError('not_found', 404);
  const site = checkSite(input);
  if (!site.ok) throw invalid(site.errors);
  const d = await db();
  const user = await createUser(d, { ...input, account_type: 'individual', agree: true }, prefs);
  await d.q(`update users set role = 'admin' where id = $1`, [user.id]);
  await write(d, 'site', JSON.stringify(site.value));
  await d.q(`delete from app_settings where key = 'setup_code'`);
  return user;
}

/* ---------- Notification keys, made once and then kept ---------- */

export async function getSecret(key: string, make: () => string): Promise<string> {
  const d = await db();
  const found = await read(d, key);
  if (found) return found;
  // If two servers get here together, both end up using the first value that was stored.
  await d.q('insert into app_settings (key, value) values ($1,$2) on conflict (key) do nothing', [key, make()]);
  return (await read(d, key))!;
}

/* ---------- Upkeep ---------- */

/** Once a day, quietly removes what is no longer needed. The privacy policy promises these limits. */
export async function upkeep() {
  const d = await db();
  const due = await d.one(
    `insert into app_settings (key, value) values ('upkeep', '1') on conflict (key) do update set updated_at = now()
       where app_settings.updated_at < now() - interval '20 hours' returning key`);
  if (!due) return;
  await d.q(`update blood_requests b set contact_name = '', phone = '', whatsapp = '' from posts p
              where p.id = b.post_id and (b.phone <> '' or b.whatsapp <> '' or b.contact_name <> '')
                and (b.needed_at < now() - interval '30 days' or (p.status = 'resolved' and p.updated_at < now() - interval '30 days'))`);
  await (await import('./seed')).refreshDemo(d);
  await d.q('delete from sessions where expires_at < now()');
  await d.q('delete from reset_tokens where expires_at < now()');
  await d.q(`delete from rate_events where created_at < now() - interval '1 day'`);
  await d.q(`delete from contact_messages where status = 'handled' and handled_at < now() - interval '180 days'`);
  await d.q(`delete from reports where status = 'handled' and handled_at < now() - interval '1 year'`);
}

/* ---------- The team ---------- */

export const isStaff = (v: Viewer | null): boolean => !!v && (v.role === 'admin' || v.role === 'moderator');

export function requireAdmin(viewer: Viewer) {
  if (viewer.role !== 'admin') throw new AppError('not_found', 404);
}
