import 'server-only';
import { createTransport } from 'nodemailer';
import { dictionaries } from '@/lib/i18n';
import type { Lang } from '@/lib/constants';
import { normalizeLogin } from '@/lib/validation';
import { hashSecret, hashToken, newId, newToken } from './crypto';
import { db } from './db';
import { AppError, invalid } from './errors';
import { getSite, siteAddress } from './site';

/** Email is optional. Without it, the team sends the link by hand from the admin area. */
export const canEmail = () => !!process.env.SMTP_URL;

export async function sendEmail(to: string, subject: string, text: string) {
  const from = process.env.MAIL_FROM || new URL(process.env.SMTP_URL!).username.replace('%40', '@');
  await createTransport(process.env.SMTP_URL!).sendMail({ from: `ShareBridge <${from}>`, to, subject, text });
}

/** A private link that works once, for one day. Making a new one cancels the older ones. */
export async function makeResetLink(userId: string): Promise<string> {
  const token = newToken();
  const d = await db();
  await d.q('delete from reset_tokens where user_id = $1', [userId]);
  await d.q(`insert into reset_tokens (token_hash, user_id, expires_at) values ($1,$2, now() + interval '1 day')`, [hashToken(token), userId]);
  return `${await siteAddress()}/reset?token=${token}`;
}

/** The answer is the same whether or not the account exists, so nobody can use this to find out who is registered. */
export async function askForReset(input: Record<string, unknown>, lang: Lang): Promise<{ by: 'email' | 'team' }> {
  const login = normalizeLogin(input.login);
  if (!login) throw invalid({ login: 'login_invalid' });
  const byEmail = login.includes('@') && canEmail();
  const d = await db();
  const user = await d.one<{ id: string; name: string; is_demo: boolean }>(
    'select u.id, u.is_demo, p.name from users u join profiles p on p.user_id = u.id where u.login_id = $1 and u.suspended_at is null', [login]);
  if (user && !user.is_demo) {
    if (byEmail) {
      const t = dictionaries[lang].recovery;
      const link = await makeResetLink(user.id);
      const site = await getSite();
      await sendEmail(login, t.mailSubject, [t.mailBody, link, t.mailIgnore, site.operator].filter(Boolean).join('\n\n'))
        .catch((e: Error) => { console.error('Email could not be sent:', e.message); throw new AppError('server', 502); });
    } else {
      const open = await d.one(`select 1 from contact_messages where user_id = $1 and topic = 'password' and status = 'open'`, [user.id]);
      if (!open) await d.q(`insert into contact_messages (id, topic, user_id, name, reply_to) values ($1,'password',$2,$3,$4)`, [newId(), user.id, user.name, login]);
    }
  }
  return { by: byEmail ? 'email' : 'team' };
}

const owner = async (token: unknown) => typeof token === 'string'
  ? (await db()).one<{ user_id: string }>(
      `select r.user_id from reset_tokens r join users u on u.id = r.user_id where r.token_hash = $1 and r.expires_at > now() and u.suspended_at is null`, [hashToken(token)])
  : null;

export const resetLinkWorks = async (token: unknown) => !!(await owner(token));

export async function redeemResetLink(input: Record<string, unknown>): Promise<string> {
  const password = typeof input.password === 'string' ? input.password : '';
  if (password.length < 8 || password.length > 200) throw invalid({ password: 'password_short' });
  const row = await owner(input.token);
  if (!row) throw new AppError('link_expired', 410);
  const hash = await hashSecret(password);
  await (await db()).tx(async (t) => {
    const used = await t.one('delete from reset_tokens where token_hash = $1 returning user_id', [hashToken(String(input.token))]);
    if (!used) throw new AppError('link_expired', 410);
    await t.q('delete from reset_tokens where user_id = $1', [row.user_id]);
    await t.q('update users set password_hash = $2 where id = $1', [row.user_id, hash]);
    await t.q('delete from sessions where user_id = $1', [row.user_id]);
  });
  return row.user_id;
}
