// Deletes everything stored on this computer, so ShareBridge starts again from the beginning. It asks first.
import { existsSync, readFileSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';

const folder = path.resolve(process.env.SHAREBRIDGE_DATA_DIR || 'data/db');
const lock = path.join(folder, '..', 'server.lock');
if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs < 20_000) {
  try {
    process.kill(Number(readFileSync(lock, 'utf8')), 0);
    console.error('ShareBridge is running. Stop it first (Ctrl+C), then run this again.');
    process.exit(1);
  } catch { /* the program that made this file has ended */ }
}
if (!process.argv.includes('--yes')) {
  const ask = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await ask.question('This deletes every account, post, message and photo stored on this computer. Type "delete" to go on: ');
  ask.close();
  if (answer.trim().toLowerCase() !== 'delete') { console.log('Nothing was deleted.'); process.exit(0); }
}
rmSync(folder, { recursive: true, force: true });
rmSync(lock, { force: true });
console.log('Done. The next "npm run dev" starts from the beginning, with the sample data.');
