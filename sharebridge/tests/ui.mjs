// Uses ShareBridge the way a person does, in a real browser window that you cannot see.
// Needs Google Chrome or Microsoft Edge to be installed. Nothing is downloaded.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { startTestServer } from './server.mjs';
import { inDhaka } from './client.mjs';

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const { url, stop, setupCode } = await startTestServer(3211);
let browser;
for (const channel of ['chrome', 'msedge', 'chromium']) {
  try { browser = await chromium.launch({ channel, args: ['--no-proxy-server', ...(process.platform === 'linux' ? ['--no-sandbox'] : [])] }); break; } catch { /* try the next one */ }
}
if (!browser) { await stop(); throw new Error('Install Google Chrome or Microsoft Edge to run these tests.'); }

const problems = [];
let passed = 0;
async function check(name, work) {
  try { await work(); passed++; console.log(`  \u2714 ${name}`); } catch (e) { problems.push(name); console.log(`  \u2716 ${name}\n    ${String(e.message).split('\n').slice(0, 12).join('\n    ')}`); }
}
const crashes = [];
async function visitor(options = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US', permissions: ['clipboard-read', 'clipboard-write'], ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  page.on('pageerror', (e) => crashes.push(`${page.url()}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(m.text())) crashes.push(`${page.url()}: ${m.text()}`); });
  return { context, page };
}
const DEMO = ['requester', 'donor', 'educator', 'learner', 'guardian', 'giver', 'organization', 'child'];
async function signIn(page, who, next = '/') {
  await page.goto(`${url}/signin?next=${encodeURIComponent(next)}`);
  await page.locator('section[aria-labelledby=demo-title] button').nth(DEMO.indexOf(who)).click();
  await page.click('button[type=submit]');
  await page.waitForURL(`${url}${next}`);
}
const choose = (page, text) => page.locator('label.tile', { hasText: new RegExp(`^${text.replace(/[+]/g, '\\+')}$`) }).first().click();
const nfc = (s) => s.normalize('NFC');

console.log('\nLanguage and appearance');
const g = await visitor();
await check('Opens in Bangla in an English browser, and switches at once without a reload', async () => {
  await g.page.goto(url);
  assert.equal(await g.page.locator('html').getAttribute('lang'), 'bn');
  assert.equal(await g.page.locator('a:visible, button:visible').count(), 5);
  await g.page.click('a[href="/settings"]');
  await g.page.evaluate(() => { window.sameDocument = true; });
  await g.page.click('label:has-text("English")');
  await g.page.getByRole('heading', { name: 'Settings', exact: true }).waitFor();
  assert.equal(await g.page.evaluate(() => window.sameDocument), true);
});
await check('Dark mode and large text apply at once and are still there after reopening', async () => {
  await g.page.click('label:has-text("Dark Mode")');
  await g.page.click('label:has-text("Largest")');
  const p2 = await g.context.newPage();
  await p2.goto(`${url}/blood`);
  const html = p2.locator('html');
  assert.deepEqual([await html.getAttribute('lang'), await html.getAttribute('data-theme'), await html.getAttribute('data-size')], ['en', 'dark', 'huge']);
  await p2.close();
});

console.log('\nFirst start and everyday use');
await check('The first administrator is created in the browser and lands in the admin area', async () => {
  const { page: p, context } = await visitor();
  await p.goto(`${url}/setup?code=${setupCode}`);
  await p.fill('input[name=name]', 'পরিচালক');
  await p.fill('input[name=login]', 'boss@example.test');
  await p.fill('input[name=password]', 'admin-password');
  await p.selectOption('select[name=district]', 'dhaka');
  await p.fill('input[name=operator]', 'পরীক্ষা দল');
  await p.click('button[type=submit]');
  await p.waitForURL(`${url}/admin`);
  await p.goto(`${url}/settings/about`);
  await p.getByText('পরীক্ষা দল').waitFor();
  await context.close();
});
await check('A demo button fills in the number and a hidden password; the eye shows it; then one press signs in', async () => {
  const { page: p, context } = await visitor();
  await p.goto(`${url}/signin`);
  assert.equal(await p.locator('section[aria-labelledby=demo-title] button').count(), 8);
  await p.getByRole('button', { name: /শিক্ষক/ }).click();
  assert.equal(await p.inputValue('input[name=login]'), '01000000003');
  assert.equal(await p.inputValue('input[name=password]'), 'demo-1234');
  assert.equal(await p.getAttribute('input[name=password]', 'type'), 'password', 'hidden at first');
  assert.equal(new URL(p.url()).pathname, '/signin', 'nothing is sent until Sign in is pressed');
  await p.getByRole('button', { name: 'পাসওয়ার্ড দেখুন'.normalize('NFC') }).click();
  assert.equal(await p.getAttribute('input[name=password]', 'type'), 'text');
  await p.getByRole('button', { name: /রক্তদাতা/ }).click();
  assert.equal(await p.getAttribute('input[name=password]', 'type'), 'password', 'hidden again for the next account');
  await p.click('button[type=submit]');
  await p.waitForURL(`${url}/profile`);
  await p.getByRole('heading', { name: 'সাকিব হাসান' }).waitFor();
  await context.close();
});
await check('The administrator adds a member, edits them, and corrects someone’s post in the browser', async () => {
  const { page: p, context } = await visitor();
  await p.goto(`${url}/signin?next=/admin`);
  await p.fill('input[name=login]', 'boss@example.test');
  await p.fill('input[name=password]', 'admin-password');
  await p.click('button[type=submit]');
  await p.waitForURL(`${url}/admin`);
  await p.getByRole('link', { name: /মোট সদস্য/ }).click();
  await p.waitForURL(`${url}/admin/users`);
  await p.getByRole('link', { name: 'নতুন সদস্য যোগ করুন' }).click();
  await p.waitForURL(`${url}/admin/users/new`);
  await p.fill('input[name=name]', 'নতুন মানুষ');
  await p.fill('input[name=login]', '01044440001');
  await p.fill('input[name=password]', 'some-password');
  await p.selectOption('select[name=district]', 'feni');
  await p.click('button[type=submit]');
  await p.waitForURL(/\/admin\/users\/\w{14}$/);
  await p.fill('input[name=name]', 'ঠিক করা নাম');
  await p.locator('main form button[type=submit]').first().click();
  await p.getByRole('heading', { name: 'ঠিক করা নাম' }).waitFor();
  await p.goto(`${url}/admin/posts?q=${encodeURIComponent('গল্পের')}`);
  await p.locator('article a').first().click();
  await p.getByText('পরিচালক হিসেবে').waitFor();
  await p.getByRole('link', { name: 'সম্পাদনা' }).click();
  await p.fill('input[name=name]', 'ছোটদের গল্পের বই');
  await p.click('button[type=submit]');
  await p.getByRole('heading', { name: 'ছোটদের গল্পের বই' }).waitFor();
  await p.getByRole('link', { name: 'সাকিব হাসান' }).first().waitFor();
  assert.ok(await p.locator('main img[src^="/files/"]').count() > 0, 'the photo is still there');
  await context.close();
});
await check('A forgotten password: the person asks, the administrator sends a link, and it works', async () => {
  const person = await visitor();
  const login = `010${String(Date.now()).slice(-8)}`;
  await person.page.goto(`${url}/signup`);
  await person.page.fill('input[name=name]', 'ভুলোমনা');
  await person.page.fill('input[name=login]', login);
  await person.page.fill('input[name=password]', 'first-password');
  await person.page.selectOption('select[name=district]', 'dhaka');
  await person.page.check('input[name=agree]');
  await person.page.click('button[type=submit]');
  await person.page.waitForURL(`${url}/profile`);
  await person.context.clearCookies();
  await person.page.goto(`${url}/signin`);
  await person.page.getByRole('link', { name: 'পাসওয়ার্ড ভুলে গেছি' }).click();
  await person.page.waitForURL(`${url}/forgot`);
  await person.page.fill('input[name=login]', login);
  await person.page.click('button[type=submit]');
  await person.page.getByText('আমাদের দল সেখানেই একটি লিংক পাঠাবে', { exact: false }).waitFor();
  const boss = await visitor();
  await boss.page.goto(`${url}/signin?next=/admin/inbox`);
  await boss.page.fill('input[name=login]', 'boss@example.test');
  await boss.page.fill('input[name=password]', 'admin-password');
  await boss.page.click('button[type=submit]');
  await boss.page.waitForURL(`${url}/admin/inbox`);
  await boss.page.getByRole('button', { name: 'লিংক তৈরি করুন' }).click();
  const link = await boss.page.getByTestId('reset-link').innerText();
  assert.ok((await boss.page.locator('a[href^="https://wa.me/88010"]').getAttribute('href')).includes(encodeURIComponent(link)));
  await person.page.goto(link);
  await person.page.fill('input[name=password]', 'second-password');
  await person.page.click('button[type=submit]');
  await person.page.waitForURL(`${url}/profile`);
  await person.context.close();
  await boss.context.close();
});
await check('One tap on "needed immediately" fills in a time, which can still be changed', async () => {
  const { page: p, context } = await visitor();
  await signIn(p, 'donor', '/blood/new');
  await choose(p, 'এখনই প্রয়োজন');
  assert.match(await p.inputValue('input[name=needed_date]'), /^\d{4}-\d\d-\d\d$/);
  await p.fill('input[name=needed_time]', '21:15');
  await choose(p, '২৪ ঘণ্টার মধ্যে');
  assert.equal(await p.inputValue('input[name=needed_time]'), '21:15', 'a time someone typed is never replaced');
  await context.close();
});
await check('Searching from the list', async () => {
  const { page: p, context } = await visitor();
  await p.goto(`${url}/secondhome/need`);
  await p.fill('input[type=search]', 'গল্পের');
  await p.keyboard.press('Enter');
  await p.waitForURL(/q=/);
  await p.waitForFunction(() => document.querySelectorAll('article').length === 1);
  await p.fill('input[type=search]', 'হাতি');
  await p.keyboard.press('Enter');
  await p.getByText('এমন কিছু পাওয়া যায়নি।').waitFor();
  await context.close();
});
await check('A notification appears on the screen and carries the right link', async () => {
  const { page: p, context } = await visitor({ permissions: ['notifications', 'clipboard-read', 'clipboard-write'] });
  await p.goto(url);
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  const cdp = await context.newCDPSession(p);
  let id;
  cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => { id = e.registrations[0]?.registrationId ?? id; });
  await cdp.send('ServiceWorker.enable');
  for (let i = 0; i < 30 && !id; i++) await p.waitForTimeout(100);
  await cdp.send('ServiceWorker.deliverPushMessage', { origin: url, registrationId: id, data: JSON.stringify({ title: 'B+ রক্ত প্রয়োজন', body: 'ঢাকা', url: '/blood', tag: 't1' }) });
  const shown = await p.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); const n = await r.getNotifications(); return n.length ? { title: n[0].title, url: n[0].data.url } : null; });
  assert.deepEqual(await shown.jsonValue(), { title: 'B+ রক্ত প্রয়োজন', url: '/blood' });
  await context.close();
});
await check('Without a connection there is a helpful page instead of an error', async () => {
  const { page: p, context } = await visitor();
  await p.goto(url);
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true);
  await p.goto(`${url}/blood`);
  await p.getByText('ইন্টারনেট সংযোগ নেই').waitFor();
  await context.close();
});

console.log('\nBlood Connect');
const owner = await visitor();
const when = inDhaka(30);
let withPhone;
async function fillBlood(page, { phone = '', whatsapp = '', name = '' }) {
  await page.goto(`${url}/blood/new`);
  await choose(page, 'AB−');
  await page.locator('button:has(svg.lucide-plus)').first().click();
  await page.fill('input[name=hospital]', 'পরীক্ষামূলক হাসপাতাল');
  await page.selectOption('select[name=district]', 'sylhet');
  await page.fill('input[name=needed_date]', when.needed_date);
  await page.fill('input[name=needed_time]', '17:30');
  await choose(page, '২৪ ঘণ্টার মধ্যে');
  await page.fill('input[name=reason]', 'অস্ত্রোপচার');
  await page.fill('input[name=contact_name]', name);
  await page.fill('input[name=phone]', phone);
  await page.fill('input[name=whatsapp]', whatsapp);
}
await check('Empty form: each missing field is explained and the first one is focused', async () => {
  await signIn(owner.page, 'requester', '/blood/new');
  await owner.page.click('button[type=submit]');
  await owner.page.locator('[data-invalid=true]').first().waitFor();
  assert.ok(await owner.page.locator('[data-invalid=true]').count() >= 5);
  await owner.page.waitForFunction(() => document.activeElement?.matches('input[type=radio]'));
});
await check('The preview shows the numbers before anything is published', async () => {
  const p = owner.page;
  await fillBlood(p, { phone: '01000000021', whatsapp: '01000000022', name: 'পরীক্ষা ব্যক্তি' });
  await p.check('input[name=consent]');
  await p.click('button[type=submit]');
  await p.getByRole('heading', { name: 'সবাই যা দেখবেন' }).waitFor();
  const text = await p.locator('main').innerText();
  assert.match(text, /01000000021/); assert.match(text, /01000000022/);
  await p.click('button[type=submit]');
  await p.waitForURL(/\/blood\/\w+\?new=1/);
  withPhone = new URL(p.url()).pathname;
});
const copied = async (page) => {
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await page.getByRole('button', { name: /^(শেয়ার করুন|Share)$/ }).first().click();
  await page.locator('dialog[open] a[href^="https://wa.me/"]').waitFor();
  return nfc(await page.evaluate(() => navigator.clipboard.readText()));
};
await check('Share copies the complete Bangla message: numbers before the link, link last', async () => {
  const text = await copied(owner.page);
  const lines = text.split('\n').filter(Boolean);
  assert.equal(lines[0], nfc('🩸 জরুরি রক্তের প্রয়োজন'));
  for (const part of ['রক্তের গ্রুপ: AB−', 'পরিমাণ: ২ ব্যাগ', 'হাসপাতাল: পরীক্ষামূলক হাসপাতাল', 'স্থান: সিলেট', 'কারণ: অস্ত্রোপচার', 'জরুরিতা: ২৪ ঘণ্টার মধ্যে', 'বিকাল ৫:৩০', 'সরাসরি যোগাযোগ করুন:', 'যোগাযোগের ব্যক্তি: পরীক্ষা ব্যক্তি', 'ফোন: 01000000021', 'হোয়াটসঅ্যাপ: 01000000022', 'ShareBridge —']) assert.ok(text.includes(nfc(part)), `${part}\n${text}`);
  assert.equal(lines.at(-1), nfc(`পোস্টের লিংক: ${url}${withPhone}`));
  assert.ok(text.indexOf('01000000022') < text.indexOf(url));
  const sheet = owner.page.locator('dialog[open]');
  assert.match(nfc(await sheet.innerText()), new RegExp(nfc('পোস্ট কপি করা হয়েছে')));
  const whatsapp = new URL(await sheet.locator('a[href^="https://wa.me/"]').getAttribute('href'));
  assert.equal(nfc(whatsapp.searchParams.get('text')), text, 'WhatsApp gets exactly the same text');
  await owner.page.keyboard.press('Escape');
});
await check('A guest reading in English copies the English message from the shared link', async () => {
  const e = await visitor();
  await e.context.addCookies([{ name: 'sb_lang', value: 'en', url }]);
  await e.page.goto(url + withPhone);
  const text = await copied(e.page);
  for (const part of ['🩸 URGENT BLOOD REQUIREMENT', 'Blood Group: AB−', 'Required Units: 2', 'Location: Sylhet', 'Urgency: Within 24 hours', '5:30 PM', 'Direct Contact:', 'Phone: 01000000021', 'WhatsApp: 01000000022']) assert.ok(text.includes(part), `${part}\n${text}`);
  assert.ok(text.trimEnd().endsWith(`Post Link: ${url}${withPhone}`));
  await e.context.close();
});
await check('Without numbers there is no contact section, only the instruction to write or comment', async () => {
  const p = owner.page;
  await fillBlood(p, { name: 'নাম শুধু' });
  await p.check('input[name=consent]');
  await p.click('button[type=submit]');
  await p.getByRole('heading', { name: 'সবাই যা দেখবেন' }).waitFor();
  await p.click('button[type=submit]');
  await p.waitForURL(/\/blood\/\w+\?new=1/);
  const text = await copied(p);
  assert.ok(!/সরাসরি যোগাযোগ|ফোন:|হোয়াটসঅ্যাপ:|যোগাযোগের ব্যক্তি/.test(text), text);
  assert.ok(text.includes(nfc('যোগাযোগের জন্য পোস্টের লিংকে গিয়ে মেসেজ করুন অথবা মন্তব্য করুন।')));
});
const donor = await visitor();
await check('A guest who wants to donate signs in, comes straight back, and responds', async () => {
  const p = donor.page;
  await p.goto(url + withPhone);
  await p.getByRole('link', { name: 'আমি রক্ত দিতে আগ্রহী' }).click();
  await p.waitForURL(/\/signin\?next=/);
  await p.getByRole('button', { name: /রক্তদাতা/ }).click();
  await p.click('button[type=submit]');
  await p.waitForURL(url + withPhone);
  await p.getByRole('button', { name: 'আমি রক্ত দিতে আগ্রহী' }).click();
  await p.fill('dialog textarea', 'আমি কাছেই থাকি');
  await p.click('dialog button[type=submit]');
  await p.getByText('আপনি রক্ত দিতে আগ্রহ জানিয়েছেন'.normalize('NFC')).waitFor();
});
await check('Both people chat, and a new message arrives without reloading', async () => {
  await owner.page.goto(url);
  await owner.page.locator('a[href="/profile"] span[aria-hidden]').waitFor();
  await owner.page.goto(`${url}/profile/messages`);
  await owner.page.locator('main ul a').first().click();
  await owner.page.getByText('আমি কাছেই থাকি').waitFor();
  await donor.page.getByRole('link', { name: 'কথোপকথন দেখুন' }).click();
  await donor.page.waitForURL(/\/profile\/messages\/\w+/);
  await owner.page.fill('textarea', 'বিকাল পাঁচটায় আসতে পারবেন?');
  await owner.page.getByRole('button', { name: 'পাঠান' }).click();
  await donor.page.getByText(nfc('বিকাল পাঁচটায় আসতে পারবেন?')).waitFor();
});
await check('Resolving removes sharing, responding and numbers for everyone', async () => {
  await owner.page.goto(url + withPhone);
  await owner.page.getByRole('button', { name: nfc('প্রয়োজন পূরণ হয়েছে') }).click();
  await owner.page.getByText(nfc('এখন আর রক্তের দরকার নেই'), { exact: false }).waitFor();
  const fresh = await visitor();
  await fresh.page.goto(url + withPhone);
  assert.equal(await fresh.page.getByText('01000000021').count(), 0);
  assert.equal(await fresh.page.getByRole('button', { name: nfc('শেয়ার করুন') }).count(), 0);
  await fresh.context.close();
});

console.log('\nKnowledgeShare and SecondHome');
await check('A new educator covers private details, publishes a certificate and then an offer', async () => {
  const { page: p, context } = await visitor();
  await p.goto(`${url}/signup?next=/knowledge/teach/new`);
  await choose(p, 'স্বেচ্ছাসেবক হিসেবে');
  await p.fill('input[name=name]', 'পরীক্ষা শিক্ষক');
  await p.fill('input[name=login]', `teacher${Date.now()}@example.test`);
  await p.fill('input[name=password]', 'test-password');
  await p.selectOption('select[name=district]', 'khulna');
  await p.check('input[name=agree]');
  await p.click('button[type=submit]');
  await p.getByRole('link', { name: 'সনদ যোগ করি' }).click();
  await choose(p, nfc('এইচএসসি'));
  await p.fill('input[name=institution]', 'পরীক্ষা কলেজ');
  await p.fill('input[name=subjects]', 'গান');
  await p.locator('form button[type=submit]').click();
  await p.getByText(nfc('সংরক্ষণ করা হয়েছে।')).waitFor();
  await p.getByRole('button', { name: 'শিক্ষাগত সনদ যোগ করুন' }).click();
  // A plain white picture: afterwards, only the covered place may be black.
  const white = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 800; c.height = 600; const g2 = c.getContext('2d'); g2.fillStyle = '#fff'; g2.fillRect(0, 0, 800, 600); return c.toDataURL('image/png').split(',')[1]; });
  await p.setInputFiles('[data-testid=document-input]', { name: 'certificate.png', mimeType: 'image/png', buffer: Buffer.from(white, 'base64') });
  const area = p.getByTestId('cover-area');
  await area.scrollIntoViewIfNeeded();
  const box = await area.boundingBox();
  await p.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.25);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.5, { steps: 5 });
  await p.mouse.up();
  await p.selectOption('dialog select[name=doc_type]', 'hsc');
  await p.fill('dialog input[name=title]', 'পরীক্ষা সনদ');
  await p.check('dialog input[name=covered]');
  await p.check('dialog input[name=consent]');
  await p.click('dialog button[type=submit]');
  await p.getByText('সবাই দেখতে পাচ্ছেন').waitFor();
  const pixels = await p.evaluate(async () => {
    const img = document.querySelector('main img[src^="/files/"]'); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g2 = c.getContext('2d'); g2.drawImage(img, 0, 0); const at = (x, y) => g2.getImageData(c.width * x, c.height * y, 1, 1).data[0]; return [at(0.5, 0.4), at(0.1, 0.1), at(0.9, 0.9)];
  });
  assert.ok(pixels[0] < 40 && pixels[1] > 230 && pixels[2] > 230, `pixels ${pixels}`);
  await p.getByRole('link', { name: 'এবার শেখানোর প্রস্তাব দিন' }).click();
  await choose(p, 'সৃজনশীল কাজ');
  await p.selectOption('select[name=subject]', 'singing');
  await choose(p, 'একেবারে নতুন');
  await choose(p, 'অনলাইনে');
  await p.fill('input[name=schedule]', 'শনিবার সকাল');
  await p.check('input[name=free_confirmed]');
  await p.click('button[type=submit]');
  await p.waitForURL(/\/knowledge\/\w+\?new=1/);
  await context.close();
});
await check('Giving an item with a photo', async () => {
  const p = donor.page;
  await p.goto(`${url}/secondhome/give/new`);
  await p.fill('input[name=name]', 'পরীক্ষা চেয়ার');
  await p.selectOption('select[name=category]', 'furniture');
  const photo = await p.screenshot();
  await p.setInputFiles('[data-testid=photo-input]', { name: 'chair.png', mimeType: 'image/png', buffer: photo });
  await p.locator('fieldset img').waitFor();
  await choose(p, 'ভালো');
  await p.fill('textarea[name=description]', 'কাঠের চেয়ার, ব্যবহারযোগ্য।');
  await choose(p, 'দুটোই সম্ভব');
  await p.check('input[name=item_confirmed]');
  await p.click('button[type=submit]');
  await p.waitForURL(/\/secondhome\/\w+\?new=1/);
  await p.locator('main img[src^="/files/"]').first().waitFor();
});
await check('A child account: the guardian decides about a new contact', async () => {
  const child = await visitor();
  await signIn(child.page, 'child', '/profile');
  const id = (await child.page.locator('a[href^="/u/"]').getAttribute('href')).split('/').pop();
  await donor.page.goto(`${url}/profile/messages/with/${id}`);
  await donor.page.fill('textarea', 'হ্যালো');
  await donor.page.getByRole('button', { name: 'পাঠান' }).click();
  await donor.page.getByText('অভিভাবকের তত্ত্বাবধানে চলে', { exact: false }).waitFor();
  await child.page.goto(`${url}/profile/messages`);
  await child.page.locator('main ul a').first().click();
  await child.page.fill('input[name=pin]', '2468');
  await child.page.click('main form button[type=submit]');
  await child.page.getByText('হ্যালো').waitFor();
  await child.context.close();
});

console.log('\nEvery page, in both themes and languages');
const list = async (kind) => (await (await fetch(`${url}/api/posts?kind=${kind}`)).json()).posts;
const learn = (await list('learn')).at(-1);
const teach = (await list('teach')).at(-1);
const shared = ['/', '/blood', `/blood/${(await list('blood'))[0].id}`, '/knowledge', '/knowledge/learn', `/knowledge/${learn.id}`, `/knowledge/${teach.id}`, '/secondhome', '/secondhome/need', `/secondhome/${(await list('give')).at(-1).id}`, `/u/${teach.owner.id}`, '/settings', '/settings/guide', '/settings/safety', '/settings/emergency', '/settings/contact', '/settings/about', '/settings/guidelines', '/settings/privacy', '/settings/terms', '/settings/install'];
const guestOnly = ['/profile', '/signin', '/signup', '/forgot', '/reset', '/settings/notifications'];
const inside = ['/profile', '/profile/edit', '/profile/posts', '/profile/messages', '/profile/educator', '/admin', '/admin/reports', '/admin/inbox', '/admin/site', '/admin/team', '/admin/users', '/admin/users/new', `/admin/users/${teach.owner.id}`, '/admin/posts', '/settings/notifications', '/blood/new', '/knowledge/learn/new', '/secondhome/give/new', '/secondhome/need/new'];
const guest = await visitor();
const mod = await visitor();
await mod.page.goto(`${url}/signin?next=/profile`);
await mod.page.fill('input[name=login]', 'boss@example.test');
await mod.page.fill('input[name=password]', 'admin-password');
await mod.page.click('button[type=submit]');
await mod.page.waitForURL(`${url}/profile`);
for (const theme of ['light', 'dark']) {
  for (const lang of ['bn', 'en']) {
    await check(`Accessibility rules, including contrast: ${theme}, ${lang === 'bn' ? 'Bangla' : 'English'}`, async () => {
      const found = [];
      for (const [who, paths] of [[guest, [...shared, ...guestOnly]], [mod, inside]]) {
        await who.context.addCookies([{ name: 'sb_theme', value: theme, url }, { name: 'sb_lang', value: lang, url }, { name: 'sb_size', value: 'normal', url }]);
        for (const path of paths) {
          await who.page.goto(url + path);
          await who.page.evaluate(axeSource);
          const r = await who.page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }));
          for (const v of r.violations) found.push(`${path} ${v.id}: ${v.nodes.slice(0, 2).map((n) => `${n.target} ${(n.any[0]?.message ?? '').slice(0, 140)}`).join(' | ')}`);
        }
      }
      assert.equal(found.length, 0, found.join('\n'));
    });
  }
}
for (const [label, width, size] of [['small phone (320 px)', 320, 'normal'], ['phone with the largest text', 360, 'huge'], ['tablet', 768, 'large'], ['desktop', 1280, 'normal']]) {
  await check(`Nothing runs off the side: ${label}`, async () => {
    const found = [];
    for (const lang of ['bn', 'en']) {
      for (const [who, paths] of [[guest, [...shared, ...guestOnly]], [mod, inside]]) {
        await who.page.setViewportSize({ width, height: 800 });
        await who.context.addCookies([{ name: 'sb_size', value: size, url }, { name: 'sb_lang', value: lang, url }]);
        for (const path of paths) {
          await who.page.goto(url + path);
          const over = await who.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          if (over > 0) found.push(`${path} (${lang}) by ${over}px`);
        }
      }
    }
    assert.equal(found.length, 0, found.join('\n'));
  });
}
await check('No errors in the browser during any of this', () => assert.equal(crashes.length, 0, crashes.slice(0, 5).join('\n')));

await browser.close();
await stop();
console.log(`\n${passed} passed, ${problems.length} failed`);
process.exit(problems.length ? 1 : 0);
