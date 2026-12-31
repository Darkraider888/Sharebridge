import { spawn } from 'node:child_process';
import path from 'node:path';
import { root, startTestServer } from './server.mjs';

const { url, stop, setupCode, reportUrl, pushService } = await startTestServer(3210);
const tests = spawn(process.execPath, ['--test', '--test-reporter=spec', path.join(root, 'tests', 'functional.test.mjs')], {
  stdio: 'inherit', env: { ...process.env, BASE_URL: url, SETUP_CODE: setupCode, REPORT_URL: reportUrl, PUSH_SERVICE: pushService },
});
const code = await new Promise((r) => tests.once('exit', r));
await stop();
process.exit(code ?? 1);
