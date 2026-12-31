// Sets a new password for an administrator who is locked out. Stop ShareBridge first, then run: npm run admin-password
import { randomBytes, scryptSync } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';

const folder = path.resolve(process.env.SHAREBRIDGE_DATA_DIR || 'data/db');
const lock = path.join(folder, '..', 'server.lock');
if (!existsSync(folder)) { console.error('There is no database yet. Start ShareBridge once first.'); process.exit(1); }
if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs < 20_000) {
  try { process.kill(Number(readFileSync(lock, 'utf8')), 0); console.error('ShareBridge is running. Stop it first (Ctrl+C), then run this again.'); process.exit(1); } catch { /* the program that made this file has ended */ }
}
const { PGlite } = await import('@electric-sql/pglite');
const db = await PGlite.create(folder);
const { rows } = await db.query(`select id, login_id from users where role = 'admin' order by created_at`);
if (!rows.length) { console.log('There is no administrator. Start ShareBridge and open the setup link it prints.'); await db.close(); process.exit(0); }
const ask = createInterface({ input: process.stdin, output: process.stdout });
rows.forEach((r, i) => console.log(`${i + 1}. ${r.login_id}`));
const chosen = rows.length === 1 ? rows[0] : rows[Number(await ask.question('Which one? ')) - 1];
const password = chosen ? await ask.question(`New password for ${chosen.login_id} (at least 8 characters): `) : '';
ask.close();
if (password.length < 8) console.log('Nothing was changed.');
else {
  const salt = randomBytes(16);
  const key = scryptSync(password.normalize('NFKC'), salt, 32, { N: 16384, r: 8, p: 1 });
  await db.query('update users set password_hash = $2, suspended_at = null where id = $1', [chosen.id, `scrypt$${salt.toString('base64')}$${key.toString('base64')}`]);
  await db.query('delete from sessions where user_id = $1', [chosen.id]);
  console.log('Done. Start ShareBridge and sign in with the new password.');
}
await db.close();
