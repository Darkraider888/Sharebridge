import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { LANGS, TEXT_SIZES, THEMES, type Lang, type TextSize, type Theme } from '@/lib/constants';
import { dictionaries } from '@/lib/i18n';
import { hashToken, newToken } from './crypto';
import { db } from './db';
import { AppError } from './errors';

const SESSION = 'sb_session';
const SESSION_DAYS = 30;
const YEAR = 365 * 24 * 60 * 60;

export interface Viewer {
  id: string;
  role: 'member' | 'moderator' | 'admin';
  name: string;
  account_type: 'individual' | 'volunteer' | 'organization' | 'child';
  photo_id: string | null;
  district: string;
  area: string;
}

export interface Prefs { lang: Lang; theme: Theme; text_size: TextSize }

/** Behind a host's proxy the original address is in the forwarded header. */
async function isHttps(): Promise<boolean> {
  return (await headers()).get('x-forwarded-proto')?.split(',')[0] === 'https';
}

export async function startSession(userId: string) {
  const token = newToken();
  const d = await db();
  await d.q('delete from sessions where expires_at < now()');
  await d.q(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + interval '${SESSION_DAYS} days')`, [hashToken(token), userId]);
  (await cookies()).set(SESSION, token, {
    httpOnly: true, sameSite: 'lax', secure: await isHttps(), path: '/', maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION)?.value;
  if (token) await (await db()).q('delete from sessions where token_hash = $1', [hashToken(token)]);
  jar.delete(SESSION);
}

/** Who is asking, or null for a guest. Read once per request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const token = (await cookies()).get(SESSION)?.value;
  if (!token) return null;
  return (await db()).one<Viewer>(
    `select u.id, u.role, p.name, p.account_type, p.photo_id, p.district, p.area
       from sessions s join users u on u.id = s.user_id join profiles p on p.user_id = u.id
      where s.token_hash = $1 and s.expires_at > now() and u.suspended_at is null`,
    [hashToken(token)],
  );
});

export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) throw new AppError('sign_in', 401);
  return viewer;
}

const oneOf = <T extends string>(list: readonly T[], v: string | undefined, fallback: T): T =>
  (list as readonly string[]).includes(v ?? '') ? (v as T) : fallback;

/** Bangla, light and normal size unless this person has chosen something else. The browser's language is never consulted. */
export const getPrefs = cache(async (): Promise<Prefs> => {
  const jar = await cookies();
  return {
    lang: oneOf(LANGS, jar.get('sb_lang')?.value, 'bn'),
    theme: oneOf(THEMES, jar.get('sb_theme')?.value, 'light'),
    text_size: oneOf(TEXT_SIZES, jar.get('sb_size')?.value, 'normal'),
  };
});

export async function writePrefCookies(p: Prefs) {
  const jar = await cookies();
  const options = { path: '/', maxAge: YEAR, sameSite: 'lax' as const };
  jar.set('sb_lang', p.lang, options);
  jar.set('sb_theme', p.theme, options);
  jar.set('sb_size', p.text_size, options);
}

export async function getUi() {
  const { lang } = await getPrefs();
  return { lang, t: dictionaries[lang] };
}
