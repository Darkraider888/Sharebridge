import 'server-only';
import type { DocCategory } from '@/lib/constants';
import { DOC_CATEGORIES, DOC_TYPES } from '@/lib/constants';
import type { DocumentView, Educator, Person } from '@/lib/types';
import {
  checkEducator, checkPin, checkProfile, checkSignup, cleanText, normalizeLogin,
} from '@/lib/validation';
import { hashSecret, matchesSecret, newId } from './crypto';
import { db, type Db } from './db';
import { AppError, invalid } from './errors';
import { storeFile } from './files';
import { clearLimit, limit } from './http';
import type { Prefs, Viewer } from './session';

/** Everything about a person that is safe to show in public. Sign-in details and private contacts are not in this list. */
export const personSql = (idExpr: string) => `(
  select json_build_object(
    'id', x.user_id, 'name', x.name, 'photo_id', x.photo_id, 'account_type', x.account_type, 'affiliation', x.affiliation,
    'org_type', (select org_type from organizations g where g.user_id = x.user_id),
    'has_certificate', ${certificateSql('x.user_id')}, 'is_demo', (select is_demo from users where id = x.user_id))
  from profiles x where x.user_id = ${idExpr})`;

export const certificateSql = (idExpr: string) =>
  `exists (select 1 from educator_documents dd where dd.user_id = ${idExpr} and dd.category = 'academic' and dd.published)`;

export async function createUser(d: Db, input: Record<string, unknown>, prefs: Prefs, id = newId()): Promise<{ id: string; name: string }> {
  const { value: v, errors, ok } = checkSignup(input);
  if (!ok) throw invalid(errors);
  const [password, pin] = await Promise.all([hashSecret(v.password), v.pin ? hashSecret(v.pin) : null]);
  await d.tx(async (t) => {
    const made = await t.one(
      `insert into users (id, login_id, password_hash, guardian_name, guardian_pin_hash) values ($1,$2,$3,$4,$5)
       on conflict (login_id) do nothing returning id`,
      [id, v.login, password, v.guardian_name, pin],
    );
    if (!made) throw new AppError('login_taken', 409);
    await t.q('insert into profiles (user_id, name, account_type, district, area) values ($1,$2,$3,$4,$5)', [id, v.name, v.account, v.district, v.area]);
    await t.q('insert into preferences (user_id, lang, theme, text_size) values ($1,$2,$3,$4)', [id, prefs.lang, prefs.theme, prefs.text_size]);
    if (v.org_type) await t.q('insert into organizations (user_id, org_type) values ($1,$2)', [id, v.org_type]);
  });
  return { id, name: v.name };
}

export async function checkLogin(input: Record<string, unknown>): Promise<{ id: string; name: string; prefs: Prefs }> {
  const login = normalizeLogin(input.login);
  const password = typeof input.password === 'string' ? input.password : '';
  if (!login || !password || password.length > 200) throw new AppError('wrong_login', 401);
  const bucket = `login:${login}`;
  await limit(bucket, 8, 15);
  const row = await (await db()).one<{ id: string; password_hash: string; suspended_at: Date | null; name: string } & Prefs>(
    `select u.id, u.password_hash, u.suspended_at, p.name, f.lang, f.theme, f.text_size
       from users u join profiles p on p.user_id = u.id join preferences f on f.user_id = u.id where u.login_id = $1`,
    [login],
  );
  // The same amount of work is done for unknown accounts, so response time does not reveal who is registered.
  const ok = await matchesSecret(password, row?.password_hash ?? DUMMY);
  if (!row || !ok) throw new AppError('wrong_login', 401);
  if (row.suspended_at) throw new AppError('suspended', 403);
  await clearLimit(bucket);
  return { id: row.id, name: row.name, prefs: { lang: row.lang, theme: row.theme, text_size: row.text_size } };
}
const DUMMY = `scrypt$${Buffer.alloc(16).toString('base64')}$${Buffer.alloc(32).toString('base64')}`;

async function requirePassword(viewer: Viewer, password: unknown) {
  await limit(`password:${viewer.id}`, 8, 15);
  const row = await (await db()).one<{ password_hash: string; is_demo: boolean }>('select password_hash, is_demo from users where id = $1', [viewer.id]);
  // The published demonstration accounts must keep working for the next visitor.
  if (row?.is_demo) throw new AppError('demo_account', 403);
  if (!row || typeof password !== 'string' || !(await matchesSecret(password, row.password_hash))) throw new AppError('wrong_password', 403);
}

export async function changePassword(viewer: Viewer, input: Record<string, unknown>) {
  const next = typeof input.next === 'string' ? input.next : '';
  if (next.length < 8 || next.length > 200) throw invalid({ next: 'password_short' });
  await requirePassword(viewer, input.current);
  const d = await db();
  await d.q('update users set password_hash = $2 where id = $1', [viewer.id, await hashSecret(next)]);
  // Anyone else signed in to this account is signed out.
  await d.q('delete from sessions where user_id = $1', [viewer.id]);
}

/** The guardian can choose a new PIN by giving the present one. */
export async function changePin(viewer: Viewer, input: Record<string, unknown>) {
  if (viewer.account_type !== 'child') throw new AppError('forbidden', 403);
  const next = checkPin(input.next_pin);
  if (!next) throw invalid({ next_pin: 'pin_invalid' });
  await requireGuardian(viewer, input.pin);
  const row = await (await db()).one('update users set guardian_pin_hash = $2 where id = $1 and not is_demo returning id', [viewer.id, await hashSecret(next)]);
  if (!row) throw new AppError('demo_account', 403);
}

export async function deleteAccount(viewer: Viewer, input: Record<string, unknown>) {
  await requirePassword(viewer, input.current);
  await (await db()).q('delete from users where id = $1', [viewer.id]);
}

/**
 * On an account for someone under 18, the guardian's PIN is needed for each new post and each new contact.
 * For every other account this does nothing.
 */
export async function requireGuardian(viewer: Viewer, pin: unknown) {
  if (viewer.account_type !== 'child') return;
  const given = checkPin(pin);
  if (!given) throw new AppError('guardian_pin', 403, { pin: 'pin_invalid' });
  const bucket = `pin:${viewer.id}`;
  await limit(bucket, 6, 15);
  const row = await (await db()).one<{ guardian_pin_hash: string | null }>('select guardian_pin_hash from users where id = $1', [viewer.id]);
  if (!row?.guardian_pin_hash || !(await matchesSecret(given, row.guardian_pin_hash))) throw new AppError('guardian_pin_wrong', 403);
  await clearLimit(bucket);
}

export interface OwnProfile {
  name: string; account_type: string; district: string; area: string; photo_id: string | null;
  affiliation: string; bio: string; private_contact: string; login_id: string; guardian_name: string; org_type: string | null;
}

export const getOwnProfile = async (viewer: Viewer): Promise<OwnProfile> =>
  (await (await db()).one<OwnProfile>(
    `select p.*, u.login_id, u.guardian_name, (select org_type from organizations where user_id = u.id) as org_type
       from profiles p join users u on u.id = p.user_id where p.user_id = $1`,
    [viewer.id],
  ))!;

export async function updateProfile(viewer: Viewer, input: Record<string, unknown>) {
  const { value: v, errors, ok } = checkProfile(input);
  if (!ok) throw invalid(errors);
  const d = await db();
  if (v.photo_id && !(await d.one(`select 1 from files where id = $1 and owner_id = $2 and purpose = 'avatar'`, [v.photo_id, viewer.id]))) {
    throw new AppError('file_unreadable', 400);
  }
  await d.q(
    'update profiles set name=$2, district=$3, area=$4, affiliation=$5, bio=$6, private_contact=$7, photo_id=$8 where user_id=$1',
    [viewer.id, v.name, v.district, v.area, v.affiliation, v.bio, v.private_contact, v.photo_id],
  );
  await d.q(`delete from files where owner_id = $1 and purpose = 'avatar' and id is distinct from $2`, [viewer.id, v.photo_id]);
}

export async function savePrefs(userId: string, p: Prefs) {
  await (await db()).q('update preferences set lang=$2, theme=$3, text_size=$4 where user_id=$1', [userId, p.lang, p.theme, p.text_size]);
}

export interface PublicProfile { person: Person; district: string; area: string; bio: string; since: string; suspended: boolean; educator: Educator | null; documents: DocumentView[] }

export async function getPublicProfile(id: string): Promise<PublicProfile | null> {
  const d = await db();
  const row = await d.one<{ person: Person; district: string; area: string; bio: string; created_at: Date; suspended_at: Date | null }>(
    `select ${personSql('u.id')} as person, p.district, p.area, p.bio, u.created_at, u.suspended_at
       from users u join profiles p on p.user_id = u.id where u.id = $1`,
    [id],
  );
  if (!row) return null;
  return {
    person: row.person, district: row.district, area: row.area, bio: row.bio, since: new Date(row.created_at).toISOString(),
    suspended: !!row.suspended_at, educator: await getEducator(id), documents: await listDocuments(id, true),
  };
}

export const getEducator = async (userId: string): Promise<Educator | null> =>
  (await db()).one<Educator>('select level, institution, subjects, experience from educator_qualifications where user_id = $1', [userId]);

export async function saveEducator(viewer: Viewer, input: Record<string, unknown>) {
  if (viewer.account_type === 'child') throw new AppError('child_teach', 403);
  const { value: v, errors, ok } = checkEducator(input);
  if (!ok) throw invalid(errors);
  await (await db()).q(
    `insert into educator_qualifications (user_id, level, institution, subjects, experience) values ($1,$2,$3,$4,$5)
     on conflict (user_id) do update set level=$2, institution=$3, subjects=$4, experience=$5, updated_at=now()`,
    [viewer.id, v.level, v.institution, v.subjects, v.experience],
  );
}

export async function listDocuments(userId: string, onlyPublished: boolean): Promise<DocumentView[]> {
  const rows = await (await db()).q<DocumentView>(
    `select id, category, doc_type, title, file_id, published, created_at from educator_documents
      where user_id = $1 and (published or not $2) order by category = 'academic' desc, category, created_at`,
    [userId, onlyPublished],
  );
  return rows.map((r) => ({ ...r, created_at: new Date(r.created_at).toISOString() }));
}

export async function hasAcademicCertificate(userId: string): Promise<boolean> {
  const row = await (await db()).one<{ ok: boolean }>(
    `select ${certificateSql('$1')} and exists (select 1 from educator_qualifications where user_id = $1) as ok`, [userId]);
  return !!row?.ok;
}

export async function addDocument(viewer: Viewer, form: FormData, bytes: Buffer): Promise<{ id: string }> {
  if (viewer.account_type === 'child') throw new AppError('child_teach', 403);
  const category = String(form.get('category')) as DocCategory;
  const type = String(form.get('doc_type'));
  const title = cleanText(form.get('title')).slice(0, 80);
  if (!DOC_CATEGORIES.includes(category)) throw invalid({ category: 'choose_one' });
  if (!DOC_TYPES[category].includes(type)) throw invalid({ doc_type: 'choose_one' });
  if (!title) throw invalid({ title: 'required' });
  // Nothing is stored without both confirmations.
  if (form.get('covered') !== 'yes') throw invalid({ covered: 'consent_required' });
  if (form.get('consent') !== 'yes') throw invalid({ consent: 'consent_required' });
  const id = newId();
  await (await db()).tx(async (t) => {
    const fileId = await storeFile(t, viewer.id, 'document', bytes);
    await t.q(
      'insert into educator_documents (id, user_id, category, doc_type, title, file_id, published, consent_at) values ($1,$2,$3,$4,$5,$6,true,now())',
      [id, viewer.id, category, type, title, fileId],
    );
  });
  return { id };
}

/** The owner decides; an administrator can hide a certificate but never publish one the owner has hidden. */
export async function setDocumentPublished(viewer: Viewer, id: string, published: boolean) {
  const row = await (await db()).one('update educator_documents set published = $3 where id = $1 and (user_id = $2 or ($4 and not $3)) returning id', [id, viewer.id, published, viewer.role === 'admin']);
  if (!row) throw new AppError('not_found', 404);
}

export async function removeDocument(userId: string, id: string, anyOwner = false) {
  // Deleting the picture also deletes its document entry.
  const row = await (await db()).one(
    'delete from files where id = (select file_id from educator_documents where id = $1 and (user_id = $2 or $3)) returning id', [id, userId, anyOwner]);
  if (!row) throw new AppError('not_found', 404);
}
