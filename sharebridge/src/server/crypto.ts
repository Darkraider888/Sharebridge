import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const ALPHABET = '23456789abcdefghijkmnpqrstuvwxyz';

/** Short, unguessable and easy to read aloud: no 0/o or 1/l. 14 characters = 70 bits. */
export function newId(length = 14): string {
  return Array.from(randomBytes(length), (b) => ALPHABET[b & 31]).join('');
}

const run = (secret: string, salt: Buffer): Promise<Buffer> =>
  new Promise((ok, no) => scrypt(secret, salt, 32, { N: 16384, r: 8, p: 1 }, (e, key) => (e ? no(e) : ok(key))));

export async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64')}$${(await run(secret.normalize('NFKC'), salt)).toString('base64')}`;
}

export async function matchesSecret(secret: string, stored: string): Promise<boolean> {
  const [, salt, key] = stored.split('$');
  if (!salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await run(secret.normalize('NFKC'), Buffer.from(salt, 'base64'));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
