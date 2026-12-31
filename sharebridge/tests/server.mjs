// Starts a private copy of ShareBridge with its own empty database, so tests never touch your real data.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const next = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
const listen = (server) => new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server.address().port)));

/** Stand-ins for an email server and a browser maker's notification service. They only write down what they receive. */
async function startSinks(folder) {
  const mails = [];
  const pushes = [];
  const mail = net.createServer((s) => {
    let data = null;
    let rest = '';
    s.write('220 test\r\n');
    s.on('error', () => undefined);
    s.on('data', (chunk) => {
      rest += chunk;
      for (let at = rest.indexOf('\r\n'); at >= 0; at = rest.indexOf('\r\n')) {
        const line = rest.slice(0, at);
        rest = rest.slice(at + 2);
        if (data) { if (line === '.') { mails.push(data.join('\n')); data = null; s.write('250 ok\r\n'); } else data.push(line); }
        else if (/^DATA/i.test(line)) { data = []; s.write('354 go on\r\n'); }
        else if (/^QUIT/i.test(line)) s.end('221 bye\r\n');
        else s.write('250 ok\r\n');
      }
    });
  });
  const env = { SMTP_URL: `smtp://127.0.0.1:${await listen(mail)}`, MAIL_FROM: 'team@example.test' };
  const servers = [mail];

  // Notifications travel over https, which needs a certificate. Without openssl that one test is skipped.
  const key = path.join(folder, 'key.pem');
  const cert = path.join(folder, 'cert.pem');
  const made = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  if (made.status === 0) {
    const push = https.createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (req, res) => {
      const parts = [];
      req.on('data', (c) => parts.push(c));
      req.on('end', () => {
        pushes.push({ path: req.url, authorization: req.headers.authorization ?? '', body: Buffer.concat(parts).toString('base64') });
        res.writeHead(req.url.includes('gone') ? 410 : 201).end();
      });
    });
    env.TEST_PUSH_SERVICE = `https://localhost:${await listen(push)}/`;
    env.NODE_EXTRA_CA_CERTS = cert;
    servers.push(push);
  }
  const report = http.createServer((_, res) => res.end(JSON.stringify({ mails, pushes })));
  const reportUrl = `http://127.0.0.1:${await listen(report)}/`;
  servers.push(report);
  return { env, reportUrl, stop: () => servers.forEach((s) => { s.close(); s.closeAllConnections?.(); }) };
}

export async function startTestServer(port) {
  if (!process.argv.includes('--no-build')) {
    console.log('Building ShareBridge (about a minute)...');
    const built = spawnSync(process.execPath, [next, 'build'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
    if (built.status !== 0) throw new Error('The build failed. Run "npm run build" to see why.');
  }
  const folder = mkdtempSync(path.join(tmpdir(), 'sharebridge-test-'));
  const sinks = await startSinks(folder);
  const env = { ...process.env, ...sinks.env, SHAREBRIDGE_DATA_DIR: path.join(folder, 'db'), SEED_DEMO: 'no-admin', NODE_ENV: 'production' };
  delete env.SITE_URL;
  // TEST_DATABASE_URL runs the same tests against a separate PostgreSQL server. Use an empty database.
  delete env.DATABASE_URL;
  if (process.env.TEST_DATABASE_URL) env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const server = spawn(process.execPath, [next, 'start', '-p', String(port)], { cwd: root, env, stdio: ['ignore', 'pipe', 'inherit'] });
  let output = '';
  server.stdout.on('data', (c) => { output += c; });
  const url = `http://localhost:${port}`;
  for (let i = 0; ; i++) {
    try { if ((await fetch(`${url}/api/health`)).ok) break; } catch { /* not ready yet */ }
    if (i > 120) { server.kill(); throw new Error(`The test server did not start.\n${output}`); }
    await new Promise((r) => setTimeout(r, 500));
  }
  const stop = async () => {
    server.kill();
    sinks.stop();
    await new Promise((r) => { server.once('exit', r); setTimeout(r, 5000); });
    try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the system clears its temporary folder later */ }
  };
  return { url, stop, setupCode: output.match(/setup\?code=(\w+)/)?.[1] ?? '', reportUrl: sinks.reportUrl, pushService: sinks.env.TEST_PUSH_SERVICE ?? '' };
}
